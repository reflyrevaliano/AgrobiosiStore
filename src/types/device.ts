export interface FieldLocationSummary {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  formattedAddress: string;
  capturedAt: string;
}

export interface SavedFieldLocation extends FieldLocationSummary {
  id: string;
  label: string;
  note: string;
}

export interface NetworkDiagnostics {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
  connectionType: string;
  checkedAt: string;
}

export interface CapturedFieldPhoto {
  uri: string;
  width: number;
  height: number;
  facing: 'front' | 'back';
  capturedAt: string;
}

export interface SavedFieldPhoto extends CapturedFieldPhoto {
  id: string;
  title: string;
  note: string;
}

export type DocumentCategory = 'Uji Tanah' | 'Bukti Bayar' | 'Catatan' | 'Lainnya';

export interface PickedAgriDocument {
  name: string;
  size: number | null;
  mimeType: string;
  uri: string;
  pickedAt: string;
}

export interface SavedFieldDocument extends PickedAgriDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  note: string;
}
