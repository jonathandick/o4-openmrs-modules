// The mocked imaging system: one made-up study for each imaging order that is in progress or done.
// Nothing here is read from a PACS; nothing offers to open the images.

export interface Study {
  /** `MOCK-ACC-00` and the order id's two digits: `MOCK-ACC-0006`. */
  accession: string;
  series: number;
  images: number;
}

/** The accession number of an order's study, from the order's id (`MOCK-06`). */
export function accessionFor(orderId: string): string {
  return `MOCK-ACC-00${orderId.slice(-2)}`;
}

/** The study an imaging order started on the page gets at once: 1 series, 1 image. */
export function newStudy(orderId: string): Study {
  return { accession: accessionFor(orderId), series: 1, images: 1 };
}

export function study(orderId: string, series: number, images: number): Study {
  return { accession: accessionFor(orderId), series, images };
}
