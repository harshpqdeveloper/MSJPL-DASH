// Access control for the Diamond & LGD Inventory page — per user, managed by the admin on /admin.
// The rules live in lib/sectionLock.js (shared with ACC STORE REPORT); this keeps the inventory's
// own cookie ("jd_inventory") and signing domain, so existing unlocked sessions stay valid.
import { createSectionLock } from "./sectionLock.js";

const lock = createSectionLock({ section: "inventory", cookieName: "jd_inventory", signDomain: "jd-inventory" });

export const inventoryAccessFor = lock.accessFor;
export const isInventoryUnlocked = lock.isUnlocked;
export const checkInventoryPassword = lock.checkPassword;
export const setInventoryUnlockCookie = lock.setUnlockCookie;
export const clearInventoryUnlockCookie = lock.clearUnlockCookie;
