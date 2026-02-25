import type { AppMoveRequest } from '../types';

export interface MoveRequestState {
  requests: AppMoveRequest[];
  loading: boolean;
  error: string | null;
}

export type MoveRequestAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_REQUESTS'; payload: AppMoveRequest[] }
  | { type: 'ADD_REQUEST'; payload: AppMoveRequest }
  | { type: 'UPDATE_REQUEST'; payload: { id: string; updates: Partial<AppMoveRequest> } }
  | { type: 'DELETE_REQUEST'; payload: string };

export const initialMoveRequestState: MoveRequestState = {
  requests: [],
  loading: false,
  error: null,
};

export function moveRequestReducer(
  state: MoveRequestState,
  action: MoveRequestAction
): MoveRequestState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    
    case 'SET_ERROR':
      return { ...state, error: action.payload, loading: false };
    
    case 'SET_REQUESTS':
      return { ...state, requests: action.payload, loading: false, error: null };
    
    case 'ADD_REQUEST':
      return { 
        ...state, 
        requests: [...state.requests, action.payload],
        loading: false,
        error: null
      };
    
    case 'UPDATE_REQUEST':
      return {
        ...state,
        requests: state.requests.map(req =>
          req.id === action.payload.id
            ? { ...req, ...action.payload.updates }
            : req
        ),
        loading: false,
        error: null
      };
    
    case 'DELETE_REQUEST':
      return {
        ...state,
        requests: state.requests.filter(req => req.id !== action.payload),
        loading: false,
        error: null
      };
    
    default:
      return state;
  }
}