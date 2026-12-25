export interface User {
  uuid: string;
  display: string;
}

/** A role, location or other object that a list names. */
export interface NamedResource {
  uuid: string;
  display: string;
}

/** A user with the name of their person, where the representation asks for it. */
export type UserWithPerson = User & { person?: { display: string } };
