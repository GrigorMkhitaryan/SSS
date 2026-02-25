import { describe, it, expect } from 'vitest';
import { floorMapReducer, initialFloorMapState, type FloorMapAction } from '../../reducers/floorMapReducer';

describe('floorMapReducer', () => {
  it('should return initial state', () => {
    const result = floorMapReducer(initialFloorMapState, { type: 'SET_LOADING', payload: false });
    expect(result.loading).toBe(false);
  });

  it('should handle SET_SELECTED_BUILDING', () => {
    const action: FloorMapAction = { type: 'SET_SELECTED_BUILDING', payload: 'building-2' };
    const result = floorMapReducer(initialFloorMapState, action);
    
    expect(result.view.selectedBuilding).toBe('building-2');
    expect(result.view.selectedFloor).toBe('fm1'); // Reset to default
    expect(result.view.panOffset).toEqual({ x: 0, y: 0 }); // Reset pan
    expect(result.view.zoomLevel).toBe(1); // Reset zoom
  });

  it('should handle SET_SELECTED_FLOOR', () => {
    const action: FloorMapAction = { type: 'SET_SELECTED_FLOOR', payload: 'f2' };
    const result = floorMapReducer(initialFloorMapState, action);
    
    expect(result.view.selectedFloor).toBe('f2');
    expect(result.view.panOffset).toEqual({ x: 0, y: 0 }); // Reset pan
    expect(result.view.zoomLevel).toBe(1); // Reset zoom
  });

  it('should handle SET_ZOOM_LEVEL with bounds', () => {
    // Test normal zoom
    const action1: FloorMapAction = { type: 'SET_ZOOM_LEVEL', payload: 2 };
    const result1 = floorMapReducer(initialFloorMapState, action1);
    expect(result1.view.zoomLevel).toBe(2);

    // Test min bound
    const action2: FloorMapAction = { type: 'SET_ZOOM_LEVEL', payload: 0.1 };
    const result2 = floorMapReducer(initialFloorMapState, action2);
    expect(result2.view.zoomLevel).toBe(0.5); // Min is 0.5

    // Test max bound
    const action3: FloorMapAction = { type: 'SET_ZOOM_LEVEL', payload: 5 };
    const result3 = floorMapReducer(initialFloorMapState, action3);
    expect(result3.view.zoomLevel).toBe(3); // Max is 3
  });

  it('should handle SET_PAN_OFFSET', () => {
    const action: FloorMapAction = { type: 'SET_PAN_OFFSET', payload: { x: 100, y: 50 } };
    const result = floorMapReducer(initialFloorMapState, action);
    expect(result.view.panOffset).toEqual({ x: 100, y: 50 });
  });

  it('should handle SET_DRAGGING', () => {
    const action: FloorMapAction = {
      type: 'SET_DRAGGING',
      payload: { isDragging: true, dragStart: { x: 10, y: 20 } }
    };
    const result = floorMapReducer(initialFloorMapState, action);
    
    expect(result.view.isDragging).toBe(true);
    expect(result.view.dragStart).toEqual({ x: 10, y: 20 });
  });

  it('should handle RESET_VIEW', () => {
    // Create modified state
    const modifiedState = floorMapReducer(initialFloorMapState, {
      type: 'SET_ZOOM_LEVEL',
      payload: 2
    });
    const modifiedState2 = floorMapReducer(modifiedState, {
      type: 'SET_PAN_OFFSET',
      payload: { x: 100, y: 100 }
    });

    // Reset view
    const action: FloorMapAction = { type: 'RESET_VIEW' };
    const result = floorMapReducer(modifiedState2, action);

    expect(result.view.zoomLevel).toBe(1);
    expect(result.view.panOffset).toEqual({ x: 0, y: 0 });
    expect(result.view.isDragging).toBe(false);
  });

  it('should handle PDF-related actions', () => {
    // Test upload modal
    const action1: FloorMapAction = { type: 'SET_SHOW_UPLOAD_MODAL', payload: true };
    const result1 = floorMapReducer(initialFloorMapState, action1);
    expect(result1.pdf.showUploadModal).toBe(true);

    // Test PDF opacity with bounds
    const action2: FloorMapAction = { type: 'SET_PDF_OPACITY', payload: 0.8 };
    const result2 = floorMapReducer(initialFloorMapState, action2);
    expect(result2.pdf.pdfOpacity).toBe(0.8);

    // Test opacity min bound
    const action3: FloorMapAction = { type: 'SET_PDF_OPACITY', payload: 0.05 };
    const result3 = floorMapReducer(initialFloorMapState, action3);
    expect(result3.pdf.pdfOpacity).toBe(0.1); // Min is 0.1

    // Test opacity max bound
    const action4: FloorMapAction = { type: 'SET_PDF_OPACITY', payload: 1.5 };
    const result4 = floorMapReducer(initialFloorMapState, action4);
    expect(result4.pdf.pdfOpacity).toBe(1); // Max is 1
  });

  it('should handle SET_PAGE_NUMBER with bounds', () => {
    // Set up state with number of pages
    const stateWithPages = floorMapReducer(initialFloorMapState, {
      type: 'SET_PDF_PAGES',
      payload: 5
    });

    // Test normal page number
    const action1: FloorMapAction = { type: 'SET_PAGE_NUMBER', payload: 3 };
    const result1 = floorMapReducer(stateWithPages, action1);
    expect(result1.pdf.pageNumber).toBe(3);

    // Test min bound
    const action2: FloorMapAction = { type: 'SET_PAGE_NUMBER', payload: 0 };
    const result2 = floorMapReducer(stateWithPages, action2);
    expect(result2.pdf.pageNumber).toBe(1); // Min is 1

    // Test max bound
    const action3: FloorMapAction = { type: 'SET_PAGE_NUMBER', payload: 10 };
    const result3 = floorMapReducer(stateWithPages, action3);
    expect(result3.pdf.pageNumber).toBe(5); // Max is numPages
  });

  it('should handle RESET_PDF_STATE', () => {
    // Create modified PDF state
    const modifiedState = floorMapReducer(initialFloorMapState, {
      type: 'SET_SHOW_UPLOAD_MODAL',
      payload: true
    });

    const action: FloorMapAction = { type: 'RESET_PDF_STATE' };
    const result = floorMapReducer(modifiedState, action);

    expect(result.pdf.showUploadModal).toBe(false);
    expect(result.pdf.uploadedPdf).toBe(null);
    expect(result.pdf.pdfUrl).toBe(null);
    expect(result.pdf.pageNumber).toBe(1);
    expect(result.pdf.pdfOpacity).toBe(0.5);
  });

  it('should handle SET_SELECTED_WORKSTATION', () => {
    const action: FloorMapAction = { type: 'SET_SELECTED_WORKSTATION', payload: 'workstation-123' };
    const result = floorMapReducer(initialFloorMapState, action);
    expect(result.selectedWorkstationId).toBe('workstation-123');
  });

  it('should handle DATA_CHANGED', () => {
    const initialTime = initialFloorMapState.lastUpdate;
    const action: FloorMapAction = { type: 'DATA_CHANGED' };
    const result = floorMapReducer(initialFloorMapState, action);
    expect(result.lastUpdate).toBeGreaterThan(initialTime);
  });
});