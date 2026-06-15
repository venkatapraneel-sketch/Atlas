export interface JobRecord {
  _id: string;
  externalId: string;
  source: string;
  title: string;
  company: string;
  location: string;
  url: string;
  active: boolean;
  description: string;
  embedding: number[];
  terms: string[];
  atsPlatform?: "greenhouse" | "lever" | "ashby";
  atsSlug?: string;
  atsConfidence?: number;
  datePosted: number;
}
