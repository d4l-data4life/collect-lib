import { IANAZone, Zone } from 'luxon';

/** Turns an IANA zone name into a luxon zone; undefined if the name is not a known zone. */
export type IANAZoneResolver = (name: string) => Zone | undefined;

// luxon validates IANA zones with Intl, so without Intl (e.g. in goja) no zone is valid
const luxonIANAZone: IANAZoneResolver = (name) =>
  IANAZone.isValidZone(name) ? IANAZone.create(name) : undefined;

let resolver: IANAZoneResolver = luxonIANAZone;

export const resolveIANAZone = (name: string): Zone | undefined => resolver(name);

/**
 * Replaces how participant IANA zones are resolved, for runtimes without Intl.
 * The Go export (src/go/completion.ts) uses it to take zones from Go.
 * Not part of the package's public exports.
 */
export const setIANAZoneResolver = (next: IANAZoneResolver): void => {
  resolver = next;
};
