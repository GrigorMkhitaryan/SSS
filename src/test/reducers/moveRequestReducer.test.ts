import { describe, it, expect } from 'vitest';
import { moveRequestReducer, initialMoveRequestState, MoveRequestAction } from '../../reducers/moveRequestReducer';
import type { AppMoveRequest } from '../../types';

const mockMoveRequest: AppMoveRequest = {
  id: '1',
  type: 'employee',
  entityId: 'emp-1',
  entityName: 'John Doe',
  currentLocation: 'Building A',
  targetWorkstationId: 'ws-1',
  targetWorkstationCode: 'B1-F1-001',
  scheduledDate: '2024-01-15',
  reason: 'Team reorganization',
  status: 'planned',
  priority: 'medium',
  requestedBy: 'Manager',
  requestedDate: '2024-01-10',
  affectedEmployees: ['emp-1']
};

describe('moveRequestReducer', () => {
  it('should return initial state', () => {
    const result = moveRequestReducer(initialMoveRequestState, { type: 'SET_LOADING', payload: false });
    expect(result.loading).toBe(false);
    expect(result.requests).toEqual([]);
    expect(result.error).toBe(null);
  });

  it('should handle SET_LOADING', () => {
    const action: MoveRequestAction = { type: 'SET_LOADING', payload: true };
    const result = moveRequestReducer(initialMoveRequestState, action);
    expect(result.loading).toBe(true);
  });

  it('should handle SET_ERROR', () => {
    const action: MoveRequestAction = { type: 'SET_ERROR', payload: 'Test error' };
    const result = moveRequestReducer(initialMoveRequestState, action);
    expect(result.error).toBe('Test error');
    expect(result.loading).toBe(false);
  });

  it('should handle ADD_REQUEST', () => {
    const action: MoveRequestAction = { type: 'ADD_REQUEST', payload: mockMoveRequest };
    const result = moveRequestReducer(initialMoveRequestState, action);
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0]).toEqual(mockMoveRequest);
    expect(result.loading).toBe(false);
    expect(result.error).toBe(null);
  });

  it('should handle UPDATE_REQUEST', () => {
    const state = {
      ...initialMoveRequestState,
      requests: [mockMoveRequest]
    };
    const action: MoveRequestAction = {
      type: 'UPDATE_REQUEST',
      payload: { id: '1', updates: { status: 'approved' } }
    };
    const result = moveRequestReducer(state, action);
    expect(result.requests[0].status).toBe('approved');
  });

  it('should handle DELETE_REQUEST', () => {
    const state = {
      ...initialMoveRequestState,
      requests: [mockMoveRequest]
    };
    const action: MoveRequestAction = { type: 'DELETE_REQUEST', payload: '1' };
    const result = moveRequestReducer(state, action);
    expect(result.requests).toHaveLength(0);
  });
});