import * as Atom from "effect/reactivity/Atom";

import {
  fetchDonorsEffect,
  importDonationsEffect,
} from "../services/MassDonationService";
import type { DonationImportRow } from "../domain/donationImport";

/**
 * Thin, swappable React-facing layer. Both atoms are parameterised by the auth
 * token via `Atom.family` so they can be created from a component that reads
 * the token from `AuthContext`.
 *
 * If `@effect/atom-react` ever proves too unstable, only this file changes —
 * the domain schema and the service Effect stay untouched.
 */

/** Async list of the current user's donors, exposed as an `AsyncResult`. */
export const donorListAtom = Atom.family((token: string) =>
  Atom.make(fetchDonorsEffect(token)),
);

/**
 * Writable action atom. Writing the validated rows starts the import and
 * exposes its state as an `AsyncResult`; use with
 * `useAtomSet(..., { mode: "promise" })` to await the result.
 */
export const importDonationsAtom = Atom.family((token: string) =>
  Atom.fn((rows: readonly DonationImportRow[]) => importDonationsEffect(token, rows)),
);
