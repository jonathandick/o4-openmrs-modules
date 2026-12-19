// The settings' defaults (spec, "Settings"). Pure data. Concept ids are CIEL's, padded with "A"s to 36 characters.
import type { Compartment, Option } from './types.ts';

export const ciel = (n: number) => String(n).padEnd(36, 'A');

export interface MortuarySettings {
  compartments: Compartment[];
  placesOfDeath: Option[];
  relationships: Option[];
  otherRelationship: string;
  requireBurialPermit: boolean;
}

export const OTHER_RELATIONSHIP = ciel(5622);

export const DEFAULT_SETTINGS: MortuarySettings = {
  compartments: [
    { id: 'MC-01', name: 'Compartment 1', capacity: 3 },
    { id: 'MC-02', name: 'Compartment 2', capacity: 3 },
    { id: 'MC-03', name: 'Compartment 3', capacity: 3 },
    { id: 'MC-04', name: 'Compartment 4', capacity: 3 },
  ],
  placesOfDeath: [
    { id: ciel(1589), label: 'In this hospital' },
    { id: ciel(142934), label: 'Brought in dead' },
    { id: ciel(1536), label: 'Home' },
    { id: ciel(1601), label: 'En route to a health facility' },
    { id: ciel(5622), label: 'Other' },
    { id: ciel(1067), label: 'Unknown' },
  ],
  relationships: [
    { id: ciel(5617), label: 'Partner or spouse' },
    { id: ciel(1527), label: 'Parent' },
    { id: ciel(1528), label: 'Child' },
    { id: ciel(972), label: 'Sibling' },
    { id: ciel(973), label: 'Grandparent' },
    { id: ciel(1529), label: 'Grandchild' },
    { id: ciel(5620), label: 'Other family member' },
    { id: ciel(5618), label: 'Friend' },
    { id: OTHER_RELATIONSHIP, label: 'Other' },
  ],
  otherRelationship: OTHER_RELATIONSHIP,
  requireBurialPermit: true,
};
