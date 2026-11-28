/**
 * Comprehensive Concurrency & Security Verification Suite
 *
 * Verifies:
 * 1. JWT signing, verification, tampering detection, and expiration.
 * 2. Request authentication gate (unauthenticated / invalid tokens rejected with 401).
 * 3. Request-scoped tenant database isolation via AsyncLocalStorage.
 * 4. Concurrency test: simultaneous interleaved requests for two distinct workshops
 *    never cross-contaminate models or database targets.
 */

const assert = require('assert');
const path = require('path');
const { signToken, verifyToken } = require('./backend/utils/jwt');
const { tenantStorage, getTenantModels } = require('./backend/utils/tenantModels');
const Customer = require('./backend/models/Customer');
const WorkOrder = require('./backend/models/WorkOrder');
const Invoice = require('./backend/models/Invoice');
const { requireAuth } = require('./backend/middleware/authMiddleware');

async function runTestSuite() {
  console.log('====================================================');
  console.log('   GARAGE CRM - CONCURRENCY & SECURITY TEST SUITE   ');
  console.log('====================================================\n');

  // ─── 1. JWT Security & Tamper Detection ────────────────────────────────────
  console.log('--- TEST 1: JWT Signature & Tamper Detection ---');
  const validPayload = {
    sub: 'user_alpha_123',
    username: 'alpha_owner',
    businessId: 'biz_alpha',
    databaseName: 'garage_alpha_db',
    role: 'owner',
  };

  const validToken = signToken(validPayload, undefined, 3600);
  const decoded = verifyToken(validToken);
  assert.strictEqual(decoded.username, 'alpha_owner');
  assert.strictEqual(decoded.databaseName, 'garage_alpha_db');
  console.log('  ✔ Valid token successfully signed and verified');

  // Tamper signature
  const parts = validToken.split('.');
  const tamperedSig = parts[2].slice(0, -3) + 'XYZ';
  const tamperedToken = `${parts[0]}.${parts[1]}.${tamperedSig}`;
  let tamperCaught = false;
  try {
    verifyToken(tamperedToken);
  } catch (err) {
    tamperCaught = true;
    assert(err.message.includes('signature'), 'Should detect signature tamper');
  }
  assert(tamperCaught, 'Tampered token must be rejected');
  console.log('  ✔ Tampered token signature successfully rejected');

  // Tamper payload
  const tamperedPayloadStr = Buffer.from(JSON.stringify({ ...validPayload, role: 'superadmin' })).toString('base64url');
  const tamperedPayloadToken = `${parts[0]}.${tamperedPayloadStr}.${parts[2]}`;
  let payloadTamperCaught = false;
  try {
    verifyToken(tamperedPayloadToken);
  } catch (err) {
    payloadTamperCaught = true;
  }
  assert(payloadTamperCaught, 'Tampered payload must be rejected');
  console.log('  ✔ Tampered claims successfully rejected');

  // Expired token
  const expiredToken = signToken(validPayload, undefined, -10); // expired 10s ago
  let expiredCaught = false;
  try {
    verifyToken(expiredToken);
  } catch (err) {
    expiredCaught = true;
    assert(err.message.includes('expired'), 'Should detect expiration');
  }
  assert(expiredCaught, 'Expired token must be rejected');
  console.log('  ✔ Expired token successfully rejected\n');

  // ─── 2. Middleware Auth Gate Enforcement ───────────────────────────────────
  console.log('--- TEST 2: Middleware Auth Gate Enforcement ---');

  // Mock Request & Response helpers
  function createMockReqRes(headers = {}, ip = '192.168.1.50') {
    const req = {
      headers,
      ip,
      hostname: 'garage-cloud.vercel.app',
    };
    let statusCode = 200;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonBody = data;
        return this;
      },
    };
    return { req, res, getStatus: () => statusCode, getBody: () => jsonBody };
  }

  // 2a. Missing Token on cloud/LAN request
  const mockMissing = createMockReqRes();
  let nextCalled = false;
  requireAuth(mockMissing.req, mockMissing.res, () => { nextCalled = true; });
  assert.strictEqual(mockMissing.getStatus(), 401);
  assert.strictEqual(mockMissing.getBody().code, 'AUTH_REQUIRED');
  assert.strictEqual(nextCalled, false);
  console.log('  ✔ Missing token correctly rejected with HTTP 401 AUTH_REQUIRED');

  // 2b. Invalid/Tampered Token
  const mockInvalid = createMockReqRes({ authorization: `Bearer ${tamperedToken}` });
  nextCalled = false;
  requireAuth(mockInvalid.req, mockInvalid.res, () => { nextCalled = true; });
  assert.strictEqual(mockInvalid.getStatus(), 401);
  assert.strictEqual(mockInvalid.getBody().code, 'AUTH_INVALID_TOKEN');
  assert.strictEqual(nextCalled, false);
  console.log('  ✔ Invalid/tampered token correctly rejected with HTTP 401 AUTH_INVALID_TOKEN');

  // 2c. Expired Token
  const mockExpired = createMockReqRes({ authorization: `Bearer ${expiredToken}` });
  nextCalled = false;
  requireAuth(mockExpired.req, mockExpired.res, () => { nextCalled = true; });
  assert.strictEqual(mockExpired.getStatus(), 401);
  assert.strictEqual(mockExpired.getBody().code, 'AUTH_TOKEN_EXPIRED');
  assert.strictEqual(nextCalled, false);
  console.log('  ✔ Expired token correctly rejected with HTTP 401 AUTH_TOKEN_EXPIRED');

  // 2d. Valid Token -> Passes & Sets req.user and tenantDb
  const mockValid = createMockReqRes({ authorization: `Bearer ${validToken}` });
  let middlewareFinished = false;
  requireAuth(mockValid.req, mockValid.res, () => {
    middlewareFinished = true;
    assert.strictEqual(mockValid.req.user.username, 'alpha_owner');
    assert.strictEqual(mockValid.req.user.databaseName, 'garage_alpha_db');
    assert(mockValid.req.tenantDb, 'req.tenantDb must be populated');
    assert(mockValid.req.models, 'req.models must be populated');
    // Inside ALS context, Customer model must resolve to garage_alpha_db
    assert.strictEqual(Customer.db.name, 'garage_alpha_db');
  });
  assert(middlewareFinished, 'Next callback must execute on valid token');
  console.log('  ✔ Valid token authenticated and bound to tenant context in ALS\n');

  // ─── 3. Concurrent Request-Scoped Tenant Isolation ─────────────────────────
  console.log('--- TEST 3: Concurrent Multi-Tenant Isolation ---');
  console.log('  Simulating simultaneous concurrent requests from:');
  console.log('    Tenant 1: Karachi Workshop (db: garage_karachi_db)');
  console.log('    Tenant 2: Lahore Workshop  (db: garage_lahore_db)');

  const tokenKarachi = signToken({
    sub: 'user_khi_1',
    username: 'khi_manager',
    businessId: 'biz_karachi',
    databaseName: 'garage_karachi_db',
    role: 'manager',
  });

  const tokenLahore = signToken({
    sub: 'user_lhr_2',
    username: 'lhr_owner',
    businessId: 'biz_lahore',
    databaseName: 'garage_lahore_db',
    role: 'owner',
  });

  async function simulateTenantRequest(token, expectedDb, expectedUser, delayMs, operationsCount = 5) {
    const mock = createMockReqRes({ authorization: `Bearer ${token}` });

    return new Promise((resolve, reject) => {
      requireAuth(mock.req, mock.res, async () => {
        try {
          const recorded = [];
          for (let i = 0; i < operationsCount; i++) {
            // Interleaved asynchronous operations
            await new Promise(r => setTimeout(r, delayMs));

            // Check model proxy database routing on every async tick
            const customerDb = Customer.db.name;
            const workOrderDb = WorkOrder.db.name;
            const invoiceDb = Invoice.db.name;

            // Instantiate a document inside this request
            const doc = new Customer({ name: `Test ${expectedUser} #${i}` });
            const docDb = doc.constructor.db.name;

            recorded.push({
              tick: i,
              customerDb,
              workOrderDb,
              invoiceDb,
              docDb,
            });

            // Strict assertion: Never bleed into the other tenant's DB!
            assert.strictEqual(customerDb, expectedDb, `Customer.db bled on tick ${i}`);
            assert.strictEqual(workOrderDb, expectedDb, `WorkOrder.db bled on tick ${i}`);
            assert.strictEqual(invoiceDb, expectedDb, `Invoice.db bled on tick ${i}`);
            assert.strictEqual(docDb, expectedDb, `Customer doc constructor bled on tick ${i}`);
          }

          resolve({
            user: expectedUser,
            expectedDb,
            verifiedTicks: recorded.length,
          });
        } catch (err) {
          reject(err);
        }
      });
    });
  }

  // Run 10 simultaneous interleaved requests across both workshops
  const concurrentTasks = [
    simulateTenantRequest(tokenKarachi, 'garage_karachi_db', 'khi_manager', 15, 6),
    simulateTenantRequest(tokenLahore, 'garage_lahore_db', 'lhr_owner', 10, 6),
    simulateTenantRequest(tokenKarachi, 'garage_karachi_db', 'khi_manager', 25, 4),
    simulateTenantRequest(tokenLahore, 'garage_lahore_db', 'lhr_owner', 20, 4),
    simulateTenantRequest(tokenKarachi, 'garage_karachi_db', 'khi_manager', 5, 8),
    simulateTenantRequest(tokenLahore, 'garage_lahore_db', 'lhr_owner', 12, 8),
  ];

  const results = await Promise.all(concurrentTasks);

  console.log(`  ✔ Successfully ran ${results.length} concurrent tenant operations simultaneously!`);
  for (const r of results) {
    console.log(`    - Request [${r.user}] performed ${r.verifiedTicks} queries strictly against [${r.expectedDb}]`);
  }
  console.log('  ✔ Zero cross-workshop data contamination detected.\n');

  // ─── 4. Non-Context Fallback & Cloud Guard ─────────────────────────────────
  console.log('--- TEST 4: Fallback Outside Async Context & Cloud Guard ---');
  // Outside any request context (desktop mode), proxy safely returns default model
  const defaultCustomer = Customer.modelName;
  assert.strictEqual(defaultCustomer, 'Customer');
  console.log('  ✔ Outside ALS context, desktop mode safely accesses default Mongoose model');

  // When running under cloud (VERCEL=1), accessing model without tenant context must throw error
  process.env.VERCEL = '1';
  let cloudGuardCaught = false;
  try {
    const _ = Customer.db;
  } catch (err) {
    cloudGuardCaught = true;
    assert(err.message.includes('outside a tenant-isolated request context'), 'Cloud guard must prevent master DB fallback');
  }
  delete process.env.VERCEL;
  assert(cloudGuardCaught, 'Cloud guard must throw error when unauthenticated');
  console.log('  ✔ Cloud environment strictly blocks accidental fallback to master database');

  // ─── 5. Production JWT_SECRET Mandatory Refusal ─────────────────────────────
  console.log('--- TEST 5: Production JWT_SECRET Mandatory Refusal ---');
  const { getJwtSecret } = require('./backend/utils/jwt');
  const prevSecret = process.env.JWT_SECRET;
  const prevEnv = process.env.NODE_ENV;

  delete process.env.JWT_SECRET;
  process.env.NODE_ENV = 'production';
  let refusalCaught = false;
  try {
    getJwtSecret();
  } catch (err) {
    refusalCaught = true;
    assert(err.message.includes('JWT_SECRET environment variable is mandatory in production'));
  }
  process.env.JWT_SECRET = prevSecret;
  process.env.NODE_ENV = prevEnv;
  assert(refusalCaught, 'Application must refuse to start without JWT_SECRET in production');
  console.log('  ✔ Application strictly refuses to start in production without JWT_SECRET');

  // ─── 6. Server-Side Role Enforcement ────────────────────────────────────────
  console.log('--- TEST 6: Server-Side Role Enforcement ---');
  const { requireRole } = require('./backend/middleware/authMiddleware');
  const ownerReq = { user: { role: 'owner' } };
  const staffReq = { user: { role: 'staff' } };
  let ownerPassed = false;
  let staffBlocked = false;

  const ownerMiddleware = requireRole(['owner']);
  ownerMiddleware(ownerReq, {}, () => { ownerPassed = true; });
  assert(ownerPassed, 'Owner must be permitted');

  const mockRes = createMockReqRes();
  ownerMiddleware(staffReq, mockRes.res, () => {});
  assert.strictEqual(mockRes.getStatus(), 403);
  assert.strictEqual(mockRes.getBody().code, 'AUTH_FORBIDDEN');
  console.log('  ✔ Server-side requireRole strictly blocks unauthorized roles with HTTP 403 AUTH_FORBIDDEN');

  console.log('\n====================================================');
  console.log('   ALL CONCURRENCY & SECURITY TESTS PASSED (100%)    ');
  console.log('====================================================\n');
}

runTestSuite().catch(err => {
  console.error('\n❌ TEST SUITE FAILED:', err);
  process.exit(1);
});
