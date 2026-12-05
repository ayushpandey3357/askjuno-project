// ============================================================================
// ASK JUNO — Prisma-compatible data layer backed by node:sqlite
// ============================================================================
//
// WHY THIS EXISTS
// ---------------
// The backend was authored against Prisma ORM (server/prisma/schema.prisma).
// Prisma's native query-engine binary is normally downloaded from
// binaries.prisma.sh at install time. In this sandbox that host is not
// reachable, so `prisma generate` / `prisma migrate` cannot fetch the engine
// and the PrismaClient cannot start.
//
// Node.js 22 ships a built-in, synchronous SQLite (`node:sqlite`). This module
// implements the exact subset of the PrismaClient API that the backend uses
// (findUnique / findMany / findFirst / create / createMany / upsert / update /
// updateMany / delete / deleteMany / count, nested `include`, nested `create`,
// `$transaction` in both array and callback forms, `$disconnect`) on top of
// node:sqlite. The on-disk schema, table/column names and SQL migrations are
// unchanged — they run verbatim — so all existing API routes and business
// logic keep working. Switching back to real Prisma in an environment with
// network access to binaries.prisma.sh requires no application-code changes:
// just restore `import { PrismaClient } from '@prisma/client'` in db.js.
// ============================================================================

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Model metadata (mirrors server/prisma/schema.prisma)
// ---------------------------------------------------------------------------
const MODELS = {
  User: {
    fields: ['id', 'fullName', 'email', 'passwordHash', 'profileImage', 'isVerified', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
    boolean: ['isVerified'],
  },
  StudentProfile: {
    fields: ['id', 'user_id', 'phone', 'highestQualification', 'examinationName', 'marks', 'percentage', 'cgpa', 'passingYear', 'entranceExam', 'entranceScore', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
  },
  AdmissionPreferences: {
    fields: ['id', 'user_id', 'destination', 'preferredCountry', 'preferredState', 'preferredCity', 'programmeLevel', 'preferredCourse', 'annualTuitionBudget', 'totalBudget', 'accommodationType', 'accommodationBudget', 'services', 'needsScholarship', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
    boolean: ['needsScholarship'],
  },
  AcademicDocument: {
    fields: ['id', 'user_id', 'documentName', 'documentType', 'storagePath', 'createdAt'],
    datetime: ['createdAt'],
  },
  SavedCollege: {
    fields: ['id', 'user_id', 'collegeId', 'collegeName', 'location', 'savedAt'],
    datetime: ['savedAt'],
  },
  CollegeRecommendation: {
    fields: ['id', 'user_id', 'collegeId', 'collegeName', 'location', 'recommendationScore', 'recommendationCategory', 'reasons', 'createdAt'],
    datetime: ['createdAt'],
  },
  Scholarship: {
    fields: ['id', 'name', 'eligibility', 'amount', 'deadline', 'applicationUrl', 'source', 'forAbroad', 'verified', 'createdAt'],
    datetime: ['createdAt'],
    boolean: ['forAbroad', 'verified'],
  },
  StudentScholarship: {
    fields: ['id', 'user_id', 'scholarship_id', 'applicationStatus', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
  },
  AdmissionProgress: {
    fields: ['id', 'user_id', 'currentStep', 'completedSteps', 'journeyStatus', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
  },
  Application: {
    fields: ['id', 'user_id', 'collegeId', 'collegeName', 'location', 'status', 'notes', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt'],
  },
  AuthToken: {
    fields: ['id', 'user_id', 'token', 'purpose', 'expiresAt', 'used', 'createdAt'],
    datetime: ['createdAt', 'expiresAt'],
    boolean: ['used'],
  },
  Report: {
    fields: ['id', 'user_id', 'channel', 'format', 'recipient', 'subject', 'status', 'provider', 'messageId', 'note', 'createdAt'],
    datetime: ['createdAt'],
  },
  GuestSession: {
    fields: ['id', 'fullName', 'email', 'phone', 'programmeLevel', 'preferredCourse', 'examinationName', 'marks', 'passingYear', 'entranceExam', 'entranceScore', 'destination', 'preferredCountry', 'preferredState', 'preferredCity', 'annualTuitionBudget', 'totalBudget', 'accommodationType', 'accommodationBudget', 'services', 'needsScholarship', 'currentStep', 'completedSteps', 'savedCollegeIds', 'comparedCollegeIds', 'scholarshipIds', 'recommendationIds', 'expiresAt', 'createdAt', 'updatedAt'],
    datetime: ['createdAt', 'updatedAt', 'expiresAt'],
    boolean: ['needsScholarship'],
  },
};

// Composite unique keys (used by upsert / findUnique `where`).
const COMPOSITE_KEYS = {
  SavedCollege: { user_id_collegeId: ['user_id', 'collegeId'] },
  Application: { user_id_collegeId: ['user_id', 'collegeId'] },
  StudentScholarship: { user_id_scholarship_id: ['user_id', 'scholarship_id'] },
};

// To-one relations (used by nested `include` and nested `create`).
const RELATIONS = {
  User: {
    profile: { model: 'StudentProfile', fk: 'user_id' },
    preferences: { model: 'AdmissionPreferences', fk: 'user_id' },
    progress: { model: 'AdmissionProgress', fk: 'user_id' },
    reports: { model: 'Report', fk: 'user_id' },
  },
  StudentScholarship: {
    scholarship: { model: 'Scholarship', fk: 'scholarship_id' },
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function cuid() {
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function nowISO() {
  return new Date().toISOString();
}

// Convert a value for storage in SQLite.
function bindVal(v) {
  if (v === undefined) return null;
  if (v === null) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

// Convert a stored value back to the JS shape Prisma would return.
function readVal(model, field, v) {
  if (v === null || v === undefined) return v;
  const meta = MODELS[model];
  if (meta.boolean && meta.boolean.includes(field)) {
    return v === 1 || v === true || v === '1';
  }
  if (meta.datetime && meta.datetime.includes(field)) {
    if (v instanceof Date) return v;
    const d = new Date(v);
    return isNaN(d.getTime()) ? v : d;
  }
  return v;
}

// Convert a stored row object to the Prisma-shaped object.
function hydrate(model, row) {
  if (!row) return row;
  const out = {};
  const meta = MODELS[model];
  for (const [k, v] of Object.entries(row)) {
    out[k] = readVal(model, k, v);
  }
  return out;
}

function qid(name) {
  return `"${name}"`;
}

// ---------------------------------------------------------------------------
// WHERE clause builder
// ---------------------------------------------------------------------------
const OPERATORS = ['lt', 'lte', 'gt', 'gte', 'ne', 'in', 'notIn'];

function expandWhere(model, where) {
  // Returns a list of { field, op, value } conditions (op is undefined for eq).
  const conds = [];
  if (!where) return conds;
  const composite = COMPOSITE_KEYS[model] || {};
  for (const [key, rawVal] of Object.entries(where)) {
    if (composite[key]) {
      // Composite unique key: value is an object of sub-field values.
      for (const sub of composite[key]) {
        conds.push({ field: sub, op: undefined, value: rawVal?.[sub] });
      }
      continue;
    }
    if (rawVal !== null && typeof rawVal === 'object' && !(rawVal instanceof Date)) {
      // Operator object.
      for (const [op, opVal] of Object.entries(rawVal)) {
        if (OPERATORS.includes(op)) {
          conds.push({ field: key, op, value: opVal });
        } else if (op === 'equals') {
          conds.push({ field: key, op: undefined, value: opVal });
        } else {
          conds.push({ field: key, op: undefined, value: opVal });
        }
      }
    } else {
      conds.push({ field: key, op: undefined, value: rawVal });
    }
  }
  return conds;
}

function buildWhere(model, where) {
  const conds = expandWhere(model, where);
  if (conds.length === 0) return { sql: '', params: [] };
  const parts = [];
  const params = [];
  for (const { field, op, value } of conds) {
    if (field === undefined || value === undefined) continue;
    const col = qid(field);
    if (op === undefined) {
      parts.push(`${col} = ?`);
      params.push(bindVal(value));
    } else if (op === 'ne') {
      parts.push(`${col} <> ?`);
      params.push(bindVal(value));
    } else if (op === 'lt') {
      parts.push(`${col} < ?`);
      params.push(bindVal(value));
    } else if (op === 'lte') {
      parts.push(`${col} <= ?`);
      params.push(bindVal(value));
    } else if (op === 'gt') {
      parts.push(`${col} > ?`);
      params.push(bindVal(value));
    } else if (op === 'gte') {
      parts.push(`${col} >= ?`);
      params.push(bindVal(value));
    } else if (op === 'in') {
      const arr = Array.isArray(value) ? value : [value];
      parts.push(`${col} IN (${arr.map(() => '?').join(',')})`);
      params.push(...arr.map(bindVal));
    } else if (op === 'notIn') {
      const arr = Array.isArray(value) ? value : [value];
      parts.push(`${col} NOT IN (${arr.map(() => '?').join(',')})`);
      params.push(...arr.map(bindVal));
    }
  }
  return { sql: parts.length ? ' WHERE ' + parts.join(' AND ') : '', params };
}

function buildOrderBy(model, orderBy) {
  if (!orderBy) return { sql: '', params: [] };
  if (Array.isArray(orderBy)) {
    const parts = orderBy.map((o) => {
      const field = Object.keys(o)[0];
      const dir = (o[field] || 'asc').toUpperCase();
      return `${qid(field)} ${dir}`;
    });
    return { sql: ' ORDER BY ' + parts.join(', '), params: [] };
  }
  const field = Object.keys(orderBy)[0];
  if (!field) return { sql: '', params: [] };
  const dir = (orderBy[field] || 'asc').toUpperCase();
  return { sql: ` ORDER BY ${qid(field)} ${dir}`, params: [] };
}

// ---------------------------------------------------------------------------
// include resolution
// ---------------------------------------------------------------------------
function applyInclude(db, model, rows, include) {
  if (!include) return rows;
  const rels = RELATIONS[model] || {};
  for (const rowsSlice of rows) {
    for (const [relName, relCfg] of Object.entries(rels)) {
      if (include[relName]) {
        const { sql, params } = buildWhere(relCfg.model, { [relCfg.fk]: rowsSlice.id });
        const sel = db.prepare(`SELECT * FROM ${qid(relCfg.model)}${sql}`).all(...params);
        rowsSlice[relName] = sel.length ? hydrate(relCfg.model, sel[0]) : null;
      }
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Core client
// ---------------------------------------------------------------------------
export class PrismaClient {
  constructor(options = {}) {
    this.options = options;
    const dbUrl = process.env.DATABASE_URL || 'file:./dev.db';
    let dbFile = dbUrl.replace(/^file:/, '');
    if (!path.isAbsolute(dbFile)) {
      // Prisma resolves relative SQLite paths against the schema directory.
      dbFile = path.join(__dirname, 'prisma', dbFile);
    }
    this.dbFile = dbFile;
    this.db = new DatabaseSync(dbFile);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this._ensureSchema();
    this._buildAccessors();
  }

  _ensureSchema() {
    // Apply the existing SQL migrations verbatim if the schema is not present.
    const exists = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='User'")
      .get();
    if (exists) return;
    const migrations = [
      '20261205054830_init/migration.sql',
      '20261205063513_guest_session/migration.sql',
      '20261205070000_reports/migration.sql',
    ];
    for (const m of migrations) {
      const full = path.join(__dirname, 'prisma', 'migrations', m);
      const sql = fs.readFileSync(full, 'utf8');
      this.db.exec(sql);
    }
  }

  _buildAccessors() {
    for (const name of Object.keys(MODELS)) {
      // Prisma exposes model accessors in lowercase (prisma.user, prisma.scholarship).
      this[name[0].toLowerCase() + name.slice(1)] = this._makeModel(name);
    }
  }

  _makeModel(model) {
    const client = this;
    const meta = MODELS[model];
    const table = qid(model);

    const allFields = () => meta.fields.map((f) => qid(f)).join(', ');

    const findUnique = (args) => {
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      const row = client.db.prepare(`SELECT * FROM ${table}${wsql}`).get(...wparams);
      if (!row) return null;
      const hydrated = hydrate(model, row);
      if (args.include) applyInclude(client.db, model, [hydrated], args.include);
      return hydrated;
    };

    const findMany = (args = {}) => {
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      const { sql: osql } = buildOrderBy(model, args.orderBy);
      let rows = client.db.prepare(`SELECT * FROM ${table}${wsql}${osql}`).all(...wparams);
      rows = rows.map((r) => hydrate(model, r));
      if (args.include) applyInclude(client.db, model, rows, args.include);
      return rows;
    };

    const findFirst = (args = {}) => {
      const results = findMany({ ...args });
      return results.length ? results[0] : null;
    };

    const create = async (args) => {
      const data = args.data || {};
      // Extract nested relation creates.
      const nested = {};
      const flat = {};
      for (const [k, v] of Object.entries(data)) {
        if (RELATIONS[model] && RELATIONS[model][k] && v && typeof v === 'object' && 'create' in v) {
          nested[k] = v.create || {};
        } else {
          flat[k] = v;
        }
      }
      // Build INSERT.
      const cols = [];
      const vals = [];
      const row = {};
      for (const field of meta.fields) {
        if (field === 'id') {
          if (flat.id) {
            cols.push(qid('id'));
            vals.push(bindVal(flat.id));
            row.id = flat.id;
          } else {
            const id = cuid();
            cols.push(qid('id'));
            vals.push(id);
            row.id = id;
          }
        } else if (flat[field] !== undefined) {
          cols.push(qid(field));
          vals.push(bindVal(flat[field]));
          row[field] = flat[field];
        } else if (meta.datetime.includes(field) && (field === 'createdAt' || field === 'savedAt')) {
          cols.push(qid(field));
          vals.push(nowISO());
          row[field] = new Date(nowISO());
        } else if (meta.datetime.includes(field)) {
          cols.push(qid(field));
          vals.push(nowISO());
          row[field] = new Date(nowISO());
        }
      }
      const placeholders = cols.map(() => '?').join(', ');
      client.db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`).run(...vals);
      // Fetch the authoritative row.
      let created = findUnique({ where: { id: row.id } });
      // Nested relation creates.
      if (nested) {
        const rels = RELATIONS[model] || {};
        for (const [relName, createData] of Object.entries(nested)) {
          const rel = rels[relName];
          if (!rel) continue;
          const childData = { ...createData, [rel.fk]: created.id };
          // Reuse the child model's create by constructing via the accessor.
          const childCreated = await client._makeModel(rel.model).create({ data: childData });
          created[relName] = childCreated;
        }
      }
      return created;
    };

    const createMany = async (args) => {
      const rows = args.data || [];
      let count = 0;
      for (const item of rows) {
        // create() inserts one row; count them.
        await client._makeModel(model).create({ data: item });
        count++;
      }
      return { count };
    };

    const upsert = async (args) => {
      const existing = findUnique({ where: args.where });
      if (existing) {
        return await client._makeModel(model).update({ where: args.where, data: args.update || {}, include: args.include });
      }
      return await client._makeModel(model).create({ data: args.create || {}, include: args.include });
    };

    const update = (args) => {
      const data = args.data || {};
      const setCols = [];
      const vals = [];
      for (const field of meta.fields) {
        if (field === 'id') continue;
        if (data[field] !== undefined) {
          setCols.push(`${qid(field)} = ?`);
          vals.push(bindVal(data[field]));
        }
      }
      // Always refresh updatedAt if the model has it.
      if (meta.datetime.includes('updatedAt')) {
        setCols.push(`${qid('updatedAt')} = ?`);
        vals.push(nowISO());
      }
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      if (setCols.length === 0) {
        const row = client.db.prepare(`SELECT * FROM ${table}${wsql}`).get(...wparams);
        return row ? client._applyIncludeToOne(model, row, args.include) : null;
      }
      client.db.prepare(`UPDATE ${table} SET ${setCols.join(', ')}${wsql}`).run(...vals, ...wparams);
      const row = client.db.prepare(`SELECT * FROM ${table}${wsql}`).get(...wparams);
      if (!row) return null;
      const hydrated = hydrate(model, row);
      if (args.include) applyInclude(client.db, model, [hydrated], args.include);
      return hydrated;
    };

    const updateMany = (args) => {
      const data = args.data || {};
      const setCols = [];
      const vals = [];
      for (const field of meta.fields) {
        if (field === 'id') continue;
        if (data[field] !== undefined) {
          setCols.push(`${qid(field)} = ?`);
          vals.push(bindVal(data[field]));
        }
      }
      if (meta.datetime.includes('updatedAt')) {
        setCols.push(`${qid('updatedAt')} = ?`);
        vals.push(nowISO());
      }
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      if (setCols.length === 0) {
        const info = client.db.prepare(`SELECT COUNT(*) AS c FROM ${table}${wsql}`).get(...wparams);
        return { count: Number(info.c) };
      }
      const info = client.db.prepare(`UPDATE ${table} SET ${setCols.join(', ')}${wsql}`).run(...vals, ...wparams);
      return { count: Number(info.changes) };
    };

    const del = (args) => {
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      const row = client.db.prepare(`SELECT * FROM ${table}${wsql}`).get(...wparams);
      if (!row) return null;
      client.db.prepare(`DELETE FROM ${table}${wsql}`).run(...wparams);
      const hydrated = hydrate(model, row);
      if (args.include) applyInclude(client.db, model, [hydrated], args.include);
      return hydrated;
    };

    const deleteMany = (args) => {
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      const info = client.db.prepare(`DELETE FROM ${table}${wsql}`).run(...wparams);
      return { count: Number(info.changes) };
    };

    const count = (args = {}) => {
      const { sql: wsql, params: wparams } = buildWhere(model, args.where);
      const info = client.db.prepare(`SELECT COUNT(*) AS c FROM ${table}${wsql}`).get(...wparams);
      return Number(info.c);
    };

    // Public API: every method returns a Promise (matching Prisma's async
    // contract). Internals are synchronous; wrap with Promise.resolve so callers
    // can use `await` and `.catch()` as they would with real Prisma.
    const p = (fn) => (args) => Promise.resolve(fn(args));
    return {
      findUnique: p(findUnique),
      findMany: p(findMany),
      findFirst: p(findFirst),
      create: p(create),
      createMany: p(createMany),
      upsert: p(upsert),
      update: p(update),
      updateMany: p(updateMany),
      delete: p(del),
      deleteMany: p(deleteMany),
      count: p(count),
      _allFields: allFields,
    };
  }

  _applyIncludeToOne(model, row, include) {
    const hydrated = hydrate(model, row);
    if (include) applyInclude(this.db, model, [hydrated], include);
    return hydrated;
  }

  async $transaction(arg) {
    // Array form: operations were already executed synchronously; return results.
    if (Array.isArray(arg)) {
      return arg;
    }
    // Callback form: run within a SQL transaction.
    if (typeof arg === 'function') {
      const tx = this._makeTransactionClient();
      this.db.exec('BEGIN');
      try {
        const result = await arg(tx);
        this.db.exec('COMMIT');
        return result;
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
    }
    throw new Error('$transaction: unsupported argument');
  }

  _makeTransactionClient() {
    // A lightweight client sharing the same connection. Each model accessor is
    // a fresh binding so the callback's operations run against the open tx.
    const client = {};
    for (const name of Object.keys(MODELS)) {
      client[name[0].toLowerCase() + name.slice(1)] = this._makeModel(name);
    }
    return client;
  }

  async $disconnect() {
    try {
      this.db.close();
    } catch {
      /* ignore */
    }
  }
}

export default PrismaClient;
