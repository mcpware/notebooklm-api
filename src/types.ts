// Citation types — the core data structures for grounded answers

export interface RetrievedContext {
  text: string;
  title: string;
  uri: string;
  customMetadata?: Array<{ key: string; stringValue?: string; numericValue?: number }>;
}

export interface GroundingChunk {
  retrievedContext?: RetrievedContext;
}

export interface GroundingSupport {
  segment: {
    startIndex: number;
    endIndex: number;
    text?: string;
  };
  groundingChunkIndices: number[];
  confidenceScores?: number[];
}

export interface GroundingMetadata {
  groundingChunks?: GroundingChunk[];
  groundingSupports?: GroundingSupport[];
}

export interface Citation {
  index: number;
  document: string;
  passage: string;
  confidence?: number;
}

export interface AskResult {
  answer: string;
  citations: Citation[];
  raw_answer: string;
  model: string;
  stores_searched: string[];
}
