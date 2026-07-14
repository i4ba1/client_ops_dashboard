/**
 * Centralised DI tokens for repository / port interfaces. Use cases and
 * services depend on these symbols, never on the concrete class. This is
 * the DIP boundary: swapping a Prisma repository for an in-memory fake
 * (in tests) is a one-line change in the module that binds the token.
 */
export const USER_REPOSITORY = Symbol('IUserRepository');
export const REFRESH_TOKEN_REPOSITORY = Symbol('IRefreshTokenRepository');
export const REVOKED_ACCESS_TOKEN_REPOSITORY = Symbol('IRevokedAccessTokenRepository');
export const ACTIVITY_LOG_REPOSITORY = Symbol('IActivityLogRepository');
export const CLIENT_REPOSITORY = Symbol('IClientRepository');
export const PROJECT_REPOSITORY = Symbol('IProjectRepository');
export const PROJECT_ASSIGNEE_REPOSITORY = Symbol('IProjectAssigneeRepository');
export const TASK_REPOSITORY = Symbol('ITaskRepository');
export const INVOICE_REPOSITORY = Symbol('IInvoiceRepository');
export const INVOICE_LINE_ITEM_REPOSITORY = Symbol('IInvoiceLineItemRepository');

export const PASSWORD_HASHER = Symbol('IPasswordHasher');
export const TOKEN_SERVICE = Symbol('ITokenService');
export const STORAGE_DRIVER = Symbol('IStorageDriver');
export const NOTIFICATION_GATEWAY = Symbol('INotificationGateway');
export const EVENT_PUBLISHER = Symbol('IEventPublisher');
export const CLOCK = Symbol('IClock');

export const PASETO_PRIVATE_KEY_PEM = Symbol('PASETO_PRIVATE_KEY_PEM');
export const PASETO_PUBLIC_KEY_PEM = Symbol('PASETO_PUBLIC_KEY_PEM');
