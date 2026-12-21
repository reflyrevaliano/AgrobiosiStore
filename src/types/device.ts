export interface FieldLocationSummary {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  formattedAddress: string;
  capturedAt: string;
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

export interface PickedAgriDocument {
  name: string;
  size: number | null;
  mimeType: string;
  uri: string;
  pickedAt: string;
}
