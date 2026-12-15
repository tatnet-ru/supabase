// TatNet's shared cluster gives each project a scoped login, not a cluster admin.
export const isManagedOwner = (role?: string) => /^owner_[a-f0-9]{32}$/.test(role ?? '')
