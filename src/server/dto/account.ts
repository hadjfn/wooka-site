/**
 * DTOs "compte" — frontière API, ne jamais exposer `passwordHash`.
 */
export interface PublicUserDTO {
  id: string;
  email: string;
  name: string | null;
  role: "CUSTOMER" | "ADMIN";
}
