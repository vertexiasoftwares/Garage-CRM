/**
 * Request-Scoped Tenant Model Factory & Dynamic Model Proxy
 *
 * Implements Mongoose multi-tenancy using `connection.useDb(tenantDbName, { useCache: true })`.
 * Combined with Node.js AsyncLocalStorage, all models automatically resolve to the
 * requesting tenant's database connection without cross-request state contamination.
 *
 * Fallback: When executed outside an active request context (e.g. desktop startup or CLI),
 * calls resolve to the default model on the global Mongoose connection.
 */

const { AsyncLocalStorage } = require('async_hooks');
const mongoose = require('mongoose');

const tenantStorage = new AsyncLocalStorage();
const schemaRegistry = new Map();
const tenantModelsCache = new Map();

/**
 * Register a schema for a named model so tenant connections can compile it on demand.
 */
function registerModelSchema(modelName, schema, defaultModel) {
  schemaRegistry.set(modelName, { schema, defaultModel });
  return defaultModel;
}

/**
 * Compile or retrieve cached models bound to a specific tenant database.
 */
function getTenantModels(tenantDbName) {
  if (!tenantDbName) {
    throw new Error('Tenant database name is required to resolve tenant models.');
  }

  // Check cache for this database name
  if (tenantModelsCache.has(tenantDbName)) {
    const cached = tenantModelsCache.get(tenantDbName);
    if (cached.tenantDb && cached.tenantDb.readyState !== 0) {
      return cached;
    }
  }

  // Create or reuse cached tenant DB connection from mongoose
  const tenantDb = mongoose.connection.useDb(tenantDbName, { useCache: true });
  const models = {};

  for (const [modelName, { schema }] of schemaRegistry.entries()) {
    if (tenantDb.models && tenantDb.models[modelName]) {
      models[modelName] = tenantDb.models[modelName];
    } else {
      models[modelName] = tenantDb.model(modelName, schema);
    }
  }

  const result = { tenantDb, tenantDbName, models };
  tenantModelsCache.set(tenantDbName, result);
  return result;
}

/**
 * Resolve the currently active model for the current asynchronous execution context.
 */
function resolveModel(modelName, defaultModel) {
  const store = tenantStorage.getStore();
  if (store) {
    if (store.models && store.models[modelName]) {
      return store.models[modelName];
    }
    // On-demand compilation if registered schema exists
    if (store.tenantDb && schemaRegistry.has(modelName)) {
      const { schema } = schemaRegistry.get(modelName);
      const compiled = store.tenantDb.models[modelName] || store.tenantDb.model(modelName, schema);
      if (!store.models) store.models = {};
      store.models[modelName] = compiled;
      return compiled;
    }
    throw new Error(
      `[MULTI-TENANCY ERROR] Model '${modelName}' is not registered for tenant database '${store.tenantDbName}'.`
    );
  }

  // Strict cloud guard: never fall back to master database during unauthenticated cloud calls
  if (process.env.VERCEL) {
    throw new Error(
      `[SECURITY ERROR] Attempted to access model '${modelName}' outside a tenant-isolated request context in cloud environment.`
    );
  }

  return defaultModel;
}

/**
 * Create a transparent Proxy around a Mongoose model.
 * All method invocations, queries, constructor calls (new Model()), and static
 * property lookups dynamically delegate to the tenant's model instance.
 */
function createModelProxy(modelName, defaultModel, schema) {
  if (schema) {
    registerModelSchema(modelName, schema, defaultModel);
  }

  const customStatics = (schema && schema.statics) ? schema.statics : {};

  // Standard non-query metadata properties and introspection methods that do not access DB data
  const staticPassThrough = new Set([
    'schema',
    'modelName',
    'prototype',
    'name',
    'inspect',
    'toString',
    'valueOf',
    'discriminators',
    'base',
    'events',
    'db',
  ]);

  return new Proxy(defaultModel, {
    get(target, prop, receiver) {
      // 1. Symbol or standard metadata properties pass directly to defaultModel without DB context
      if (typeof prop === 'symbol' || staticPassThrough.has(prop)) {
        return Reflect.get(target, prop, receiver);
      }

      // 2. Pure cryptographic / schema static utility methods can run without DB context
      if (typeof prop === 'string' && typeof customStatics[prop] === 'function') {
        const staticFn = customStatics[prop];
        return staticFn.bind(target);
      }

      // 3. Database-backed model operations strictly require tenant context in cloud environment
      const activeModel = resolveModel(modelName, defaultModel);
      const val = Reflect.get(activeModel, prop, receiver);
      if (typeof val === 'function') {
        return val.bind(activeModel);
      }
      return val;
    },
    set(target, prop, value, receiver) {
      const activeModel = resolveModel(modelName, defaultModel);
      return Reflect.set(activeModel, prop, value, receiver);
    },
    construct(target, args, newTarget) {
      const activeModel = resolveModel(modelName, defaultModel);
      return Reflect.construct(activeModel, args, newTarget);
    },
    apply(target, thisArg, argArray) {
      const activeModel = resolveModel(modelName, defaultModel);
      return Reflect.apply(activeModel, thisArg, argArray);
    },
    has(target, prop) {
      return Reflect.has(target, prop);
    },
    ownKeys(target) {
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(target, prop) {
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
  });
}

/**
 * Execute a callback inside a tenant-isolated AsyncLocalStorage execution context.
 */
function runWithTenant(tenantDbName, callback) {
  if (!tenantDbName) {
    throw new Error('Tenant database name is required to run with tenant context.');
  }
  const tenant = getTenantModels(tenantDbName);
  return tenantStorage.run(
    {
      tenantDb: tenant.tenantDb,
      tenantDbName,
      models: tenant.models,
    },
    callback
  );
}

module.exports = {
  tenantStorage,
  registerModelSchema,
  getTenantModels,
  resolveModel,
  createModelProxy,
  runWithTenant,
};
