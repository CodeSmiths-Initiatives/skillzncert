import "server-only";
/* eslint-disable @typescript-eslint/no-unused-vars -- mock services keep the real call signature (token) */
import {
  DEFAULT_SETTINGS,
  defaultSemesters,
  type SemesterSettings,
  type Session,
  type Sessions,
  type StudentSemester,
} from "@/lib/semester/semesters";
import { setSharedStore, sharedStore } from "./mock-store";

/**
 * MOCK — academic sessions, semester settings and each student's semester record (keyed by
 * user id). Future Strapi: academic-session, academic-setting, enrollment semester fields and
 * semester-move (BACKEND_TODO.md). Lives in server memory.
 */
const seedSessions = (): Sessions => ({ current: "2026/2027", list: [{ key: "2026/2027", semesters: defaultSemesters("2026-06-01", 3) }] });
const sessions = () => sharedStore<Sessions>("semester-sessions", seedSessions);
const settings = () => sharedStore<SemesterSettings>("semester-settings", () => ({ ...DEFAULT_SETTINGS }));
const records = () => sharedStore<Map<number, StudentSemester>>("semester-records", () => new Map());

export async function fetchSessions(_token: string): Promise<Sessions> {
  return structuredClone(sessions());
}

export async function saveSession(_token: string, session: Session, makeCurrent: boolean): Promise<Sessions> {
  const s = sessions();
  const list = s.list.filter((x) => x.key !== session.key).concat(structuredClone(session));
  setSharedStore<Sessions>("semester-sessions", { current: makeCurrent ? session.key : s.current, list });
  return fetchSessions(_token);
}

export async function deleteSession(_token: string, key: string): Promise<Sessions> {
  const s = sessions();
  setSharedStore<Sessions>("semester-sessions", { ...s, list: s.list.filter((x) => x.key !== key) });
  return fetchSessions(_token);
}

export async function setCurrentSession(_token: string, key: string): Promise<Sessions> {
  setSharedStore<Sessions>("semester-sessions", { ...sessions(), current: key });
  return fetchSessions(_token);
}

export async function fetchSemesterSettings(_token: string): Promise<SemesterSettings> {
  return { ...settings() };
}

export async function saveSemesterSettings(_token: string, value: SemesterSettings): Promise<SemesterSettings> {
  setSharedStore("semester-settings", { ...value });
  return { ...value };
}

export async function fetchSemesterRecords(_token: string): Promise<Map<number, StudentSemester>> {
  return new Map([...records()].map(([k, v]) => [k, structuredClone(v)]));
}

export async function fetchSemesterRecord(_token: string, userId: number): Promise<StudentSemester | null> {
  const r = records().get(userId);
  return r ? structuredClone(r) : null;
}

export async function saveSemesterRecords(_token: string, list: StudentSemester[]): Promise<void> {
  for (const r of list) records().set(r.userId, structuredClone(r));
}
