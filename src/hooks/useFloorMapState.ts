import { useReducer, useCallback } from 'react';

/**
 * Floor map view state interface
 */
export interface FloorMapViewState {
  selectedBuilding: string;
  selectedFloor: string;
  zoomLevel: number;
  panOffset: { x: number; y: number };
  isDragging: boolean;
  dragStart: { x: number; y: number } | null;
}

/**
 * PDF state interface
 */
export interface PdfState {
  showUploadModal: boolean;
  uploadedPdf: File | null;
  pdfUrl: string | null;
  pageNumber: number;
  numPages: number;
  pdfOpacity: number;
}

/**
 * Complete floor map state interface
 */
export interface FloorMapState {
  view: FloorMapViewState;
  pdf: PdfState;
  selectedWorkstationId: string | null;
  floorMapId: string | null;
  zones: any[];
  pins: any[];
  loading: boolean;
  error: string | null;
  lastUpdate: number;
}

/**
 * Floor map action types
 */
export type FloorMapAction =
  | { type: 'SET_SELECTED_BUILDING'; payload: string }
  | { type: 'SET_SELECTED_FLOOR'; payload: string }
  | { type: 'SET_ZOOM_LEVEL'; payload: number }
  | { type: 'SET_PAN_OFFSET'; payload: { x: number; y: number } }
  | { type: 'SET_DRAGGING'; payload: { isDragging: boolean; dragStart: { x: number; y: number } | null } }
  | { type: 'RESET_VIEW' }
  | { type: 'SET_SHOW_UPLOAD_MODAL'; payload: boolean }
  | { type: 'SET_UPLOADED_PDF'; payload: File | null }
  | { type: 'SET_PDF_URL'; payload: string | null }
  | { type: 'SET_PAGE_NUMBER'; payload: number }
  | { type: 'SET_PDF_PAGES'; payload: number }
  | { type: 'SET_PDF_OPACITY'; payload: number }
  | { type: 'RESET_PDF_STATE' }
  | { type: 'SET_SELECTED_WORKSTATION'; payload: string | null }
  | { type: 'SET_FLOOR_MAP_ID'; payload: string | null }
  | { type: 'SET_ZONES'; payload: any[] }
  | { type: 'SET_PINS'; payload: any[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'DATA_CHANGED' };

/**
 * Initial floor map state
 */
export const initialFloorMapState: FloorMapState = {
  view: {
    selectedBuilding: 'building-1',
    selectedFloor: 'fm1',
    zoomLevel: 1,
    panOffset: { x: 0, y: 0 },
    isDragging: false,
    dragStart: null
  },
  pdf: {
    showUploadModal: false,
    uploadedPdf: null,
    pdfUrl: null,
    pageNumber: 1,
    numPages: 0,
    pdfOpacity: 0.5
  },
  selectedWorkstationId: null,
  floorMapId: null,
  zones: [],
  pins: [],
  loading: false,
  error: null,
  lastUpdate: Date.now()
};

/**
 * Floor map reducer function
 */
export function floorMapReducer(
  state: FloorMapState,
  action: FloorMapAction
): FloorMapState {
  switch (action.type) {
    case 'SET_SELECTED_BUILDING':
      return {
        ...state,
        view: {
          ...state.view,
          selectedBuilding: action.payload,
          selectedFloor: 'fm1', // Reset to default floor
          panOffset: { x: 0, y: 0 }, // Reset pan
          zoomLevel: 1 // Reset zoom
        }
      };
    
    case 'SET_SELECTED_FLOOR':
      return {
        ...state,
        view: {
          ...state.view,
          selectedFloor: action.payload,
          panOffset: { x: 0, y: 0 }, // Reset pan when changing floor
          zoomLevel: 1 // Reset zoom when changing floor
        }
      };
    
    case 'SET_ZOOM_LEVEL':
      return {
        ...state,
        view: {
          ...state.view,
          zoomLevel: Math.max(0.5, Math.min(3, action.payload)) // Clamp between 0.5 and 3
        }
      };
    
    case 'SET_PAN_OFFSET':
      return {
        ...state,
        view: {
          ...state.view,
          panOffset: action.payload
        }
      };
    
    case 'SET_DRAGGING':
      return {
        ...state,
        view: {
          ...state.view,
          isDragging: action.payload.isDragging,
          dragStart: action.payload.dragStart
        }
      };
    
    case 'RESET_VIEW':
      return {
        ...state,
        view: {
          ...state.view,
          zoomLevel: 1,
          panOffset: { x: 0, y: 0 },
          isDragging: false,
          dragStart: null
        }
      };
    
    case 'SET_SHOW_UPLOAD_MODAL':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          showUploadModal: action.payload
        }
      };
    
    case 'SET_UPLOADED_PDF':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          uploadedPdf: action.payload
        }
      };
    
    case 'SET_PDF_URL':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          pdfUrl: action.payload
        }
      };
    
    case 'SET_PAGE_NUMBER':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          pageNumber: Math.max(1, Math.min(state.pdf.numPages || 1, action.payload))
        }
      };
    
    case 'SET_PDF_PAGES':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          numPages: action.payload
        }
      };
    
    case 'SET_PDF_OPACITY':
      return {
        ...state,
        pdf: {
          ...state.pdf,
          pdfOpacity: Math.max(0.1, Math.min(1, action.payload)) // Clamp between 0.1 and 1
        }
      };
    
    case 'RESET_PDF_STATE':
      return {
        ...state,
        pdf: {
          showUploadModal: false,
          uploadedPdf: null,
          pdfUrl: null,
          pageNumber: 1,
          numPages: 0,
          pdfOpacity: 0.5
        }
      };
    
    case 'SET_SELECTED_WORKSTATION':
      return {
        ...state,
        selectedWorkstationId: action.payload
      };
    
    case 'SET_FLOOR_MAP_ID':
      return {
        ...state,
        floorMapId: action.payload
      };
    
    case 'SET_ZONES':
      return {
        ...state,
        zones: action.payload
      };
    
    case 'SET_PINS':
      return {
        ...state,
        pins: action.payload
      };
    
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload
      };
    
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        loading: false
      };
    
    case 'DATA_CHANGED':
      return {
        ...state,
        lastUpdate: Date.now()
      };
    
    default:
      return state;
  }
}

/**
 * Custom hook for managing floor map state
 */
export const useFloorMapState = () => {
  const [state, dispatch] = useReducer(floorMapReducer, initialFloorMapState);

  // View action creators
  const viewActions = {
    setSelectedBuilding: useCallback((building: string) => {
      dispatch({ type: 'SET_SELECTED_BUILDING', payload: building });
    }, []),

    setSelectedFloor: useCallback((floor: string) => {
      dispatch({ type: 'SET_SELECTED_FLOOR', payload: floor });
    }, []),

    setZoomLevel: useCallback((zoom: number) => {
      dispatch({ type: 'SET_ZOOM_LEVEL', payload: zoom });
    }, []),

    setPanOffset: useCallback((offset: { x: number; y: number }) => {
      dispatch({ type: 'SET_PAN_OFFSET', payload: offset });
    }, []),

    setDragging: useCallback((isDragging: boolean, dragStart: { x: number; y: number } | null = null) => {
      dispatch({ type: 'SET_DRAGGING', payload: { isDragging, dragStart } });
    }, []),

    resetView: useCallback(() => {
      dispatch({ type: 'RESET_VIEW' });
    }, [])
  };

  // PDF action creators
  const pdfActions = {
    setShowUploadModal: useCallback((show: boolean) => {
      dispatch({ type: 'SET_SHOW_UPLOAD_MODAL', payload: show });
    }, []),

    setUploadedPdf: useCallback((pdf: File | null) => {
      dispatch({ type: 'SET_UPLOADED_PDF', payload: pdf });
    }, []),

    setPdfUrl: useCallback((url: string | null) => {
      dispatch({ type: 'SET_PDF_URL', payload: url });
    }, []),

    setPageNumber: useCallback((page: number) => {
      dispatch({ type: 'SET_PAGE_NUMBER', payload: page });
    }, []),

    setPdfPages: useCallback((pages: number) => {
      dispatch({ type: 'SET_PDF_PAGES', payload: pages });
    }, []),

    setPdfOpacity: useCallback((opacity: number) => {
      dispatch({ type: 'SET_PDF_OPACITY', payload: opacity });
    }, []),

    resetPdfState: useCallback(() => {
      dispatch({ type: 'RESET_PDF_STATE' });
    }, [])
  };

  // General action creators
  const generalActions = {
    setSelectedWorkstation: useCallback((workstationId: string | null) => {
      dispatch({ type: 'SET_SELECTED_WORKSTATION', payload: workstationId });
    }, []),
    
    setFloorMapId: useCallback((floorMapId: string | null) => {
      dispatch({ type: 'SET_FLOOR_MAP_ID', payload: floorMapId });
    }, []),
    
    setZones: useCallback((zones: any[]) => {
      dispatch({ type: 'SET_ZONES', payload: zones });
    }, []),
    
    setPins: useCallback((pins: any[]) => {
      dispatch({ type: 'SET_PINS', payload: pins });
    }, []),

    setLoading: useCallback((loading: boolean) => {
      dispatch({ type: 'SET_LOADING', payload: loading });
    }, []),

    setError: useCallback((error: string | null) => {
      dispatch({ type: 'SET_ERROR', payload: error });
    }, []),

    dataChanged: useCallback(() => {
      dispatch({ type: 'DATA_CHANGED' });
    }, [])
  };

  return {
    state,
    viewActions,
    pdfActions,
    generalActions,
    dispatch
  };
};