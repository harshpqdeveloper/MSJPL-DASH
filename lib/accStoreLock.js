// Access control for ACC STORE REPORT — per user, managed by the admin on /admin, exactly like the
// Diamond & LGD Inventory (rules in lib/sectionLock.js), with its own cookie and passwords.
import { createSectionLock } from "./sectionLock.js";

export const accStoreLock = createSectionLock({ section: "accStore", cookieName: "jd_accstore", signDomain: "jd-accstore" });
