const mongoose = require('mongoose');
const { tenantStorage } = require('./tenantModels');

/**
 * Utility: Sequential ID Generator
 * Generates IDs like CUST-011, VEH-0053, WO-00013, etc.
 * Uses a counters collection in MongoDB and ensures no duplicate IDs.
 */

const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const defaultCounter = mongoose.models.Counter || mongoose.model('Counter', CounterSchema);

function getTenantScopedCounter() {
  const store = tenantStorage.getStore();
  if (store && store.tenantDb) {
    return store.tenantDb.models.Counter || store.tenantDb.model('Counter', CounterSchema);
  }
  return defaultCounter;
}

function getTenantScopedModel(modelName) {
  const store = tenantStorage.getStore();
  if (store && store.models && store.models[modelName]) {
    return store.models[modelName];
  }
  if (store && store.tenantDb && store.tenantDb.models[modelName]) {
    return store.tenantDb.models[modelName];
  }
  return mongoose.models[modelName];
}

const modelMap = {
  customer: { model: 'Customer', field: 'customerId' },
  vehicle: { model: 'Vehicle', field: 'vehicleId' },
  workOrder: { model: 'WorkOrder', field: 'workOrderId' },
  quotation: { model: 'Quotation', field: 'quotationId' },
  invoice: { model: 'Invoice', field: 'invoiceId' },
  part: { model: 'Part', field: 'partId' },
  mechanic: { model: 'Mechanic', field: 'mechanicId' },
  transaction: { model: 'Transaction', field: 'transactionId' },
};

const generateId = async (name, prefix, padLength = 5) => {
  const mapping = modelMap[name];
  const targetModel = mapping ? getTenantScopedModel(mapping.model) : null;
  const CounterModel = getTenantScopedCounter();

  let maxSeq = 0;
  if (targetModel) {
    const records = await targetModel.find({}, mapping.field).lean();
    for (const rec of records) {
      const val = rec[mapping.field];
      if (typeof val === 'string') {
        const match = val.match(/\d+$/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
    }
  }

  const counter = await CounterModel.findById(name);
  if (counter && counter.seq > maxSeq) {
    maxSeq = counter.seq;
  }

  // Ensure counter in database is at least the highest existing sequence
  await CounterModel.findByIdAndUpdate(
    name,
    { $set: { seq: maxSeq } },
    { upsert: true }
  );

  while (true) {
    const updated = await CounterModel.findByIdAndUpdate(
      name,
      { $inc: { seq: 1 } },
      { returnDocument: 'after', upsert: true }
    );
    const candidateId = `${prefix}-${String(updated.seq).padStart(padLength, '0')}`;

    if (targetModel) {
      const exists = await targetModel.findOne({ [mapping.field]: candidateId });
      if (!exists) return candidateId;
    } else {
      return candidateId;
    }
  }
};

const peekNextId = async (name, prefix, padLength = 5) => {
  const mapping = modelMap[name];
  let maxSeq = 0;
  const counter = await Counter.findById(name);
  if (counter && counter.seq > maxSeq) {
    maxSeq = counter.seq;
  }
  if (mapping && mongoose.models[mapping.model]) {
    const records = await mongoose.models[mapping.model].find({}, mapping.field).lean();
    for (const rec of records) {
      const val = rec[mapping.field];
      if (typeof val === 'string') {
        const match = val.match(/\d+$/);
        if (match) {
          const num = parseInt(match[0], 10);
          if (num > maxSeq) maxSeq = num;
        }
      }
    }
  }
  if (counter && maxSeq > counter.seq) {
    try {
      await Counter.findByIdAndUpdate(name, { $set: { seq: maxSeq } });
    } catch (_) {}
  }
  return `${prefix}-${String(maxSeq + 1).padStart(padLength, '0')}`;
};

module.exports = { generateId, peekNextId };

