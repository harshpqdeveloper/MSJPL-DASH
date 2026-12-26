// Access control for the Parent Wise page — per user, managed by the admin on /admin, exactly like
// Diamond & LGD Inventory and Store Operation (rules in lib/sectionLock.js). Its own cookie and
// signing domain, so unlocking another section never opens this one.
import { createSectionLock } from "./sectionLock.js";

export const parentWiseLock = createSectionLock({ section: "parentWise", cookieName: "jd_parentwise", signDomain: "jd-parentwise" });
