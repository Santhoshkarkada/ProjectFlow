export function extractMentions(text = "", members = []) {
  const rawMatches = String(text || "").match(/@([a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+|\w+)/g) || [];
  if (rawMatches.length === 0) return [];

  const normalizedMembers = (Array.isArray(members) ? members : []).map((m) => {
    const email = String(m?.email || "").toLowerCase().trim();
    const handle = email.split("@")[0] || "";
    const nameSlug = String(m?.name || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "");
    return {
      email,
      name: m?.name || handle,
      handle,
      nameSlug,
    };
  });

  const foundEmails = new Set();

  for (const raw of rawMatches) {
    const token = raw.slice(1).toLowerCase().trim();
    for (const member of normalizedMembers) {
      if (!member.email) continue;
      if (
        token === member.email ||
        token === member.handle ||
        (member.nameSlug && token === member.nameSlug)
      ) {
        foundEmails.add(member.email);
      }
    }
  }

  return Array.from(foundEmails);
}

export function highlightMentionsText(text = "") {
  return String(text || "").split(
    /(@[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+|@\w+)/g
  );
}