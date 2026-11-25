const VALID_MEMBER_ROLES = ["co-owner", "admin", "employee"];

function cleanEmail(value) {
  if (!value) return "";
  if (typeof value === "string") return value.toLowerCase().trim();
  if (typeof value === "object") {
    return String(
      value.email || value.userEmail || value.ownerEmail || ""
    )
      .toLowerCase()
      .trim();
  }
  return "";
}

export function normalizeRole(role) {
  const r = String(role || "").toLowerCase().trim();
  if (r === "owner") return "owner";
  if (r === "co-owner" || r === "co_owner" || r === "coowner") return "co-owner";
  if (r === "admin") return "admin";
  return "employee";
}

export function normalizeMember(member, ownerEmail = "") {
  const cleanOwner = cleanEmail(ownerEmail);

  if (typeof member === "string") {
    const email = cleanEmail(member);
    if (!email) return null;
    return {
      email,
      role: email === cleanOwner ? "owner" : "employee",
    };
  }

  const email = cleanEmail(
    member?.email || member?.userEmail || member?.memberEmail || ""
  );
  if (!email) return null;

  if (email === cleanOwner) {
    return { email, role: "owner" };
  }

  const normalized = normalizeRole(member?.role || "employee");
  return {
    email,
    role: normalized === "owner" ? "co-owner" : normalized,
  };
}

export function getRosterWithRoles(project) {
  const rosterMap = new Map();

  const ownerEmail = cleanEmail(
    project?.ownerEmail ||
      project?.owner ||
      project?.createdByEmail ||
      project?.createdBy ||
      ""
  );

  if (ownerEmail) {
    rosterMap.set(ownerEmail, {
      email: ownerEmail,
      role: "owner",
      isOwner: true,
    });
  }

  const listsToCheck = [
    ...(Array.isArray(project?.members) ? project.members : []),
    ...(Array.isArray(project?.invitedMembers) ? project.invitedMembers : []),
    ...(Array.isArray(project?.pendingMembers) ? project.pendingMembers : []),
  ];

  for (const m of listsToCheck) {
    const normalized = normalizeMember(m, ownerEmail);
    if (!normalized) continue;
    if (normalized.email === ownerEmail) continue;

    if (!rosterMap.has(normalized.email)) {
      rosterMap.set(normalized.email, {
        email: normalized.email,
        role: normalized.role,
        isOwner: false,
      });
    }
  }

  return Array.from(rosterMap.values());
}

export function getUserProjectAccess(project, userEmail) {
  const email = cleanEmail(userEmail);
  const roster = getRosterWithRoles(project);
  const entry = roster.find((item) => item.email === email);

  if (!entry) {
    return {
      email,
      role: null,
      isOwner: false,
      isCoOwner: false,
      isAdmin: false,
      isEmployee: false,
      canRead: false,
      canWrite: false,
      canManageRoles: false,
    };
  }

  const isOwner = entry.role === "owner";
  const isCoOwner = entry.role === "co-owner";
  const isAdmin = entry.role === "admin";
  const isEmployee = entry.role === "employee";

  return {
    email,
    role: entry.role,
    isOwner,
    isCoOwner,
    isAdmin,
    isEmployee,
    canRead: true,
    canWrite: isOwner || isCoOwner || isAdmin,
    canManageRoles: isOwner || isCoOwner,
  };
}

export function canAssignTaskTo(project, actorEmail, targetAssigneeEmail) {
  const access = getUserProjectAccess(project, actorEmail);
  const target = cleanEmail(targetAssigneeEmail);
  const actor = cleanEmail(actorEmail);

  if (!target) return true;

  const roster = getRosterWithRoles(project);
  const targetEntry = roster.find((r) => r.email === target);
  if (!targetEntry) return false;

  if (access.isOwner || access.isCoOwner) {
    return (
      target === actor ||
      targetEntry.role === "owner" ||
      targetEntry.role === "co-owner" ||
      targetEntry.role === "admin" ||
      targetEntry.role === "employee"
    );
  }

  if (access.isAdmin) {
    return targetEntry.role === "employee";
  }

  return false;
}

export function isValidAssignableRole(role) {
  return VALID_MEMBER_ROLES.includes(normalizeRole(role));
}