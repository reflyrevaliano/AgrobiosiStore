import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  DocumentCategory,
  SavedFieldDocument,
  SavedFieldLocation,
  SavedFieldPhoto,
} from '@/types/device';

const FIELD_LOG_STORAGE_KEY = '@agrobiostore/field_logs_v1';

interface StoredFieldLogs {
  locations: SavedFieldLocation[];
  photos: SavedFieldPhoto[];
  documents: SavedFieldDocument[];
}

const EMPTY_LOGS: StoredFieldLogs = {
  locations: [],
  photos: [],
  documents: [],
};

interface FieldLogContextValue {
  savedLocations: SavedFieldLocation[];
  savedPhotos: SavedFieldPhoto[];
  savedDocuments: SavedFieldDocument[];
  addLocation: (item: Omit<SavedFieldLocation, 'id'>) => SavedFieldLocation;
  updateLocation: (id: string, patch: Partial<Pick<SavedFieldLocation, 'label' | 'note' | 'formattedAddress'>>) => void;
  deleteLocation: (id: string) => void;
  addPhoto: (item: Omit<SavedFieldPhoto, 'id'>) => SavedFieldPhoto;
  updatePhoto: (id: string, patch: Partial<Pick<SavedFieldPhoto, 'title' | 'note'>>) => void;
  deletePhoto: (id: string) => void;
  addDocument: (item: Omit<SavedFieldDocument, 'id'>) => SavedFieldDocument;
  updateDocument: (id: string, patch: Partial<Pick<SavedFieldDocument, 'title' | 'category' | 'note'>>) => void;
  deleteDocument: (id: string) => void;
}

const FieldLogContext = createContext<FieldLogContextValue | undefined>(undefined);

let writeQueue: Promise<void> = Promise.resolve();

function persistLogs(next: StoredFieldLogs) {
  writeQueue = writeQueue
    .then(() => AsyncStorage.setItem(FIELD_LOG_STORAGE_KEY, JSON.stringify(next)))
    .catch((error: unknown) => {
      console.warn('Gagal menyimpan catatan lahan:', error);
    });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export function FieldLogProvider({ children }: { children: React.ReactNode }) {
  const [logs, setLogs] = useState<StoredFieldLogs>(EMPTY_LOGS);
  const currentRef = useRef<StoredFieldLogs>(EMPTY_LOGS);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await writeQueue;
        const raw = await AsyncStorage.getItem(FIELD_LOG_STORAGE_KEY);
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<StoredFieldLogs>;
        const next: StoredFieldLogs = {
          locations: Array.isArray(parsed.locations) ? parsed.locations : [],
          photos: Array.isArray(parsed.photos) ? parsed.photos : [],
          documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        };
        currentRef.current = next;
        setLogs(next);
      } catch (error) {
        console.warn('Gagal memuat catatan lahan:', error);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const commit = useCallback((updater: (current: StoredFieldLogs) => StoredFieldLogs) => {
    const next = updater(currentRef.current);
    currentRef.current = next;
    setLogs(next);
    persistLogs(next);
  }, []);

  const addLocation = useCallback((item: Omit<SavedFieldLocation, 'id'>): SavedFieldLocation => {
    const created: SavedFieldLocation = {
      ...item,
      id: makeId('loc'),
      label: item.label.trim(),
      note: item.note.trim(),
    };
    commit((curr) => ({ ...curr, locations: [created, ...curr.locations] }));
    return created;
  }, [commit]);

  const updateLocation = useCallback(
    (id: string, patch: Partial<Pick<SavedFieldLocation, 'label' | 'note' | 'formattedAddress'>>) => {
      commit((curr) => ({
        ...curr,
        locations: curr.locations.map((loc) =>
          loc.id === id
            ? {
                ...loc,
                label: patch.label !== undefined ? patch.label.trim() : loc.label,
                note: patch.note !== undefined ? patch.note.trim() : loc.note,
                formattedAddress: patch.formattedAddress !== undefined ? patch.formattedAddress.trim() : loc.formattedAddress,
              }
            : loc
        ),
      }));
    },
    [commit]
  );

  const deleteLocation = useCallback((id: string) => {
    commit((curr) => ({ ...curr, locations: curr.locations.filter((loc) => loc.id !== id) }));
  }, [commit]);

  const addPhoto = useCallback((item: Omit<SavedFieldPhoto, 'id'>): SavedFieldPhoto => {
    const created: SavedFieldPhoto = {
      ...item,
      id: makeId('img'),
      title: item.title.trim(),
      note: item.note.trim(),
    };
    commit((curr) => ({ ...curr, photos: [created, ...curr.photos] }));
    return created;
  }, [commit]);

  const updatePhoto = useCallback((id: string, patch: Partial<Pick<SavedFieldPhoto, 'title' | 'note'>>) => {
    commit((curr) => ({
      ...curr,
      photos: curr.photos.map((photo) =>
        photo.id === id
          ? {
              ...photo,
              title: patch.title !== undefined ? patch.title.trim() : photo.title,
              note: patch.note !== undefined ? patch.note.trim() : photo.note,
            }
          : photo
      ),
    }));
  }, [commit]);

  const deletePhoto = useCallback((id: string) => {
    commit((curr) => ({ ...curr, photos: curr.photos.filter((photo) => photo.id !== id) }));
  }, [commit]);

  const addDocument = useCallback((item: Omit<SavedFieldDocument, 'id'>): SavedFieldDocument => {
    const created: SavedFieldDocument = {
      ...item,
      id: makeId('doc'),
      title: item.title.trim(),
      note: item.note.trim(),
      category: item.category as DocumentCategory,
    };
    commit((curr) => ({ ...curr, documents: [created, ...curr.documents] }));
    return created;
  }, [commit]);

  const updateDocument = useCallback(
    (id: string, patch: Partial<Pick<SavedFieldDocument, 'title' | 'category' | 'note'>>) => {
      commit((curr) => ({
        ...curr,
        documents: curr.documents.map((doc) =>
          doc.id === id
            ? {
                ...doc,
                title: patch.title !== undefined ? patch.title.trim() : doc.title,
                category: patch.category ?? doc.category,
                note: patch.note !== undefined ? patch.note.trim() : doc.note,
              }
            : doc
        ),
      }));
    },
    [commit]
  );

  const deleteDocument = useCallback((id: string) => {
    commit((curr) => ({ ...curr, documents: curr.documents.filter((doc) => doc.id !== id) }));
  }, [commit]);

  const value = useMemo<FieldLogContextValue>(
    () => ({
      savedLocations: logs.locations,
      savedPhotos: logs.photos,
      savedDocuments: logs.documents,
      addLocation,
      updateLocation,
      deleteLocation,
      addPhoto,
      updatePhoto,
      deletePhoto,
      addDocument,
      updateDocument,
      deleteDocument,
    }),
    [
      logs,
      addLocation,
      updateLocation,
      deleteLocation,
      addPhoto,
      updatePhoto,
      deletePhoto,
      addDocument,
      updateDocument,
      deleteDocument,
    ]
  );

  return <FieldLogContext.Provider value={value}>{children}</FieldLogContext.Provider>;
}

export function useFieldLogs() {
  const context = useContext(FieldLogContext);
  if (!context) throw new Error('useFieldLogs harus digunakan di dalam FieldLogProvider');
  return context;
}
