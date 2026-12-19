import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { db, blogEmployeesTable } from "@workspace/db";
import { verifyEmployeePasscode } from "./auth";

export interface EmployeeProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  badge: string;
  image?: string | null;
  hasPassword?: boolean;
}

interface StoredEmployee extends EmployeeProfile {
  passwordHash?: string | null;
}

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), "data");
const EMPLOYEES_FILE = path.join(DATA_DIR, "employees.json");

const SEED_EMPLOYEES: StoredEmployee[] = [
  {
    id: "emp-1",
    name: "Aditya Anand",
    email: "aditya@rhygentech.com",
    role: "Co-Founder · Electrical Systems & Business",
    badge: "IIT BOMBAY",
    image: "/aditya.png",
  },
  {
    id: "emp-2",
    name: "Sajal Deolikar",
    email: "sajal@rhygentech.com",
    role: "Co-Founder · Embedded Systems & Algorithms",
    badge: "IIT BOMBAY",
    image: "/sajal.png",
  },
  {
    id: "emp-3",
    name: "Sannidhya Kaushal",
    email: "sannidhya@rhygentech.com",
    role: "Co-Founder · Mechanical Design & Vehicle Integration",
    badge: "IIT BOMBAY",
    image: "/sannidhya.jpg",
  },
  {
    id: "emp-4",
    name: "Devyanee Mundhe",
    email: "devyanee@rhygentech.com",
    role: "Founding Team · Strategy Head",
    badge: "LSR",
    image: "/devyanee.jpg",
  },
  {
    id: "emp-5",
    name: "Divakar Kumar",
    email: "divakar@rhygentech.com",
    role: "Founding Team · Operations Head",
    badge: "IIT BOMBAY",
    image: "/divakar.jpg",
  },
  {
    id: "emp-6",
    name: "Kshitij Vaze",
    email: "kshitij@rhygentech.com",
    role: "Founding Team · Embedded Engineer",
    badge: "PCCOE",
    image: "/kshitij.jpg",
  },
  {
    id: "emp-7",
    name: "Harshvardhan Korgaonkar",
    email: "harshvardhan@rhygentech.com",
    role: "Mechanical Design Engineer",
    badge: "COEP",
    image: "/harshvardhan.jpg",
  },
  {
    id: "emp-8",
    name: "Soham Ganesh Devne",
    email: "soham@rhygentech.com",
    role: "Embedded Systems Engineer",
    badge: "PICT",
    image: "/soham.jpg",
  },
  {
    id: "emp-9",
    name: "Arkapravo Patra",
    email: "arkapravo@rhygentech.com",
    role: "Mechanical RnD Engineer",
    badge: "IIT BOMBAY",
    image: "/arkapravo.jpg",
  },
  {
    id: "emp-10",
    name: "Aryan Thakur",
    email: "aryan@rhygentech.com",
    role: "Business Operations",
    badge: "NSUT",
    image: "/aryan.jpg",
  },
  {
    id: "emp-11",
    name: "Hrishikesh Vijay Mavily",
    email: "hrishikesh@rhygentech.com",
    role: "Embedded Systems Engineer",
    badge: "IIT BOMBAY",
    image: "/hrishikesh.jpg",
  },
];

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function toPublicProfile(emp: StoredEmployee): EmployeeProfile {
  return {
    id: emp.id,
    name: emp.name,
    email: emp.email,
    role: emp.role,
    badge: emp.badge,
    image: emp.image ?? null,
    hasPassword: Boolean(emp.passwordHash),
  };
}

function getDefaultSeedPassword(name: string): string {
  const first = name.trim().split(/\s+/)[0]?.toLowerCase() || "rhygen";
  return `${first}#2026`;
}

function withSeedPassword(emp: StoredEmployee): StoredEmployee {
  if (emp.passwordHash) return emp;
  return {
    ...emp,
    passwordHash: hashPassword(getDefaultSeedPassword(emp.name)),
  };
}

async function readJsonEmployees(): Promise<StoredEmployee[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(EMPLOYEES_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      let changed = false;
      const seedEmails = new Set(SEED_EMPLOYEES.map((e) => e.email.toLowerCase()));
      const migrated = parsed.map((emp: StoredEmployee) => {
        if (!emp.passwordHash && seedEmails.has(emp.email.toLowerCase())) {
          changed = true;
          return withSeedPassword(emp);
        }
        return emp;
      });
      if (changed) {
        await fs.writeFile(EMPLOYEES_FILE, JSON.stringify(migrated, null, 2), "utf8");
      }
      return migrated;
    }
  } catch {
    // Initialize with seed employees
  }
  const seeded = SEED_EMPLOYEES.map(withSeedPassword);
  await fs.writeFile(EMPLOYEES_FILE, JSON.stringify(seeded, null, 2), "utf8");
  return seeded;
}

async function writeJsonEmployees(list: StoredEmployee[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(EMPLOYEES_FILE, JSON.stringify(list, null, 2), "utf8");
}

async function ensureEmployeesDbSeeded(): Promise<void> {
  if (!db) return;
  const existing = await db.select({ id: blogEmployeesTable.id }).from(blogEmployeesTable).limit(1);
  if (existing.length > 0) return;
  for (const emp of SEED_EMPLOYEES) {
    await db
      .insert(blogEmployeesTable)
      .values({
        name: emp.name,
        email: emp.email,
        role: emp.role,
        badge: emp.badge,
        avatarUrl: emp.image ?? null,
        passwordHash: hashPassword(getDefaultSeedPassword(emp.name)),
        isActive: true,
      })
      .onConflictDoNothing();
  }
}

export async function listEmployees(): Promise<EmployeeProfile[]> {
  if (db) {
    await ensureEmployeesDbSeeded();
    const rows = await db
      .select()
      .from(blogEmployeesTable)
      .where(eq(blogEmployeesTable.isActive, true))
      .orderBy(asc(blogEmployeesTable.id));
    return rows.map((row) => ({
      id: String(row.id),
      name: row.name,
      email: row.email,
      role: row.role,
      badge: row.badge,
      image: row.avatarUrl ?? null,
      hasPassword: Boolean(row.passwordHash),
    }));
  }
  const list = await readJsonEmployees();
  return list.map(toPublicProfile);
}

export async function registerEmployee(input: {
  name: string;
  email: string;
  role: string;
  badge?: string;
  password: string;
}): Promise<{ employee: EmployeeProfile } | { error: string; status: number }> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  const badge = input.badge?.trim() || "RHYGEN";

  if (db) {
    await ensureEmployeesDbSeeded();
    const existing = await db
      .select()
      .from(blogEmployeesTable)
      .where(eq(blogEmployeesTable.email, email))
      .limit(1);

    if (existing.length > 0 && existing[0].passwordHash) {
      return { error: "An account with this work email already exists. Please sign in.", status: 409 };
    }

    if (existing.length > 0) {
      const [updated] = await db
        .update(blogEmployeesTable)
        .set({
          name: input.name.trim(),
          role: input.role.trim(),
          badge,
          passwordHash,
        })
        .where(eq(blogEmployeesTable.id, existing[0].id))
        .returning();
      return {
        employee: {
          id: String(updated.id),
          name: updated.name,
          email: updated.email,
          role: updated.role,
          badge: updated.badge,
          image: updated.avatarUrl ?? null,
          hasPassword: true,
        },
      };
    }

    const [inserted] = await db
      .insert(blogEmployeesTable)
      .values({
        name: input.name.trim(),
        email,
        role: input.role.trim(),
        badge,
        avatarUrl: null,
        passwordHash,
        isActive: true,
      })
      .returning();

    return {
      employee: {
        id: String(inserted.id),
        name: inserted.name,
        email: inserted.email,
        role: inserted.role,
        badge: inserted.badge,
        image: inserted.avatarUrl ?? null,
        hasPassword: true,
      },
    };
  }

  const list = await readJsonEmployees();
  const existingIdx = list.findIndex((e) => e.email.toLowerCase() === email);
  if (existingIdx !== -1 && list[existingIdx].passwordHash) {
    return { error: "An account with this work email already exists. Please sign in.", status: 409 };
  }

  if (existingIdx !== -1) {
    const updated: StoredEmployee = {
      ...list[existingIdx],
      name: input.name.trim(),
      role: input.role.trim(),
      badge,
      passwordHash,
    };
    list[existingIdx] = updated;
    await writeJsonEmployees(list);
    return { employee: toPublicProfile(updated) };
  }

  const created: StoredEmployee = {
    id: `emp-${Date.now().toString(36)}`,
    name: input.name.trim(),
    email,
    role: input.role.trim(),
    badge,
    image: null,
    passwordHash,
  };
  list.push(created);
  await writeJsonEmployees(list);
  return { employee: toPublicProfile(created) };
}

export async function authenticateEmployeeAccount(input: {
  email: string;
  secret: string;
  name?: string;
  role?: string;
  badge?: string;
  image?: string | null;
}): Promise<EmployeeProfile | null> {
  const email = input.email.trim().toLowerCase();
  const secret = input.secret.trim();

  if (db) {
    await ensureEmployeesDbSeeded();
    const rows = await db
      .select()
      .from(blogEmployeesTable)
      .where(eq(blogEmployeesTable.email, email))
      .limit(1);

    if (rows.length > 0) {
      const emp = rows[0];
      const passwordOk = emp.passwordHash ? verifyPasswordHash(secret, emp.passwordHash) : false;
      const passcodeOk = process.env.EMPLOYEE_PORTAL_PASSCODE
        ? verifyEmployeePasscode(secret)
        : !emp.passwordHash && verifyEmployeePasscode(secret);
      if (!passwordOk && !passcodeOk) return null;

      return {
        id: String(emp.id),
        name: emp.name,
        email: emp.email,
        role: emp.role,
        badge: emp.badge,
        image: emp.avatarUrl ?? null,
        hasPassword: Boolean(emp.passwordHash),
      };
    }

    if (verifyEmployeePasscode(secret) && input.name) {
      return {
        id: `ext-${Date.now().toString(36)}`,
        name: input.name.trim(),
        email,
        role: input.role?.trim() || "RHYGEN Team Member",
        badge: input.badge?.trim() || "RHYGEN",
        image: input.image ?? null,
      };
    }
    return null;
  }

  const list = await readJsonEmployees();
  const emp = list.find((e) => e.email.toLowerCase() === email);
  if (emp) {
    const passwordOk = emp.passwordHash ? verifyPasswordHash(secret, emp.passwordHash) : false;
    const passcodeOk = process.env.EMPLOYEE_PORTAL_PASSCODE
      ? verifyEmployeePasscode(secret)
      : !emp.passwordHash && verifyEmployeePasscode(secret);
    if (!passwordOk && !passcodeOk) return null;
    return toPublicProfile(emp);
  }

  if (verifyEmployeePasscode(secret) && input.name) {
    return {
      id: `ext-${Date.now().toString(36)}`,
      name: input.name.trim(),
      email,
      role: input.role?.trim() || "RHYGEN Team Member",
      badge: input.badge?.trim() || "RHYGEN",
      image: input.image ?? null,
    };
  }
  return null;
}
