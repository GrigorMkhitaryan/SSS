import { supabase, isSupabaseAvailable } from '../lib/database';
import { getEffectiveClient } from '../lib/database';
import { auditLogger } from './auditService';

export interface FloorMapData {
  id: string;
  buildingId: string;
  floorId: string;
  mapType: string;
  mapData: string;
  fileName: string;
  uploadDate: string;
  uploadedBy: string;
}

export interface PdfMapData {
  id: string;
  buildingId: string;
  floorId: string;
  pdfUrl: string;
  fileName: string;
  pageNumber: number;
  opacity: number;
  scaleFactor: number;
  offsetX: number;
  offsetY: number;
  uploadDate: string;
  uploadedBy: string;
}

export interface FloorZone {
  id: string;
  floorMapId: string;
  buildingId: string;
  floorId: string;
  name: string;
  color: string;
  svgPath?: string;
  coordinates: Array<{x: number; y: number}>;
  zoneType: string;
  isHighlighted: boolean;
  isActive: boolean;
}

export interface WorkstationPin {
  id: string;
  floorMapId: string;
  workstationId?: string;
  x: number;
  y: number;
  color: string;
  size: number;
  label?: string;
  isVisible: boolean;
}

/**
 * Floor Map Service - Handles floor map data with Supabase fallback to localStorage
 */
export const floorMapService = {
  // Get floor map for building and floor
  async getFloorMap(buildingId: string, floorId: string): Promise<FloorMapData | null> {
    if (isSupabaseAvailable()) {
      try {
        console.log('🗺️ Fetching floor map from database:', { buildingId, floorId });
        
        const { data, error } = await supabase
          .from('floor_maps')
          .select('*')
          .eq('building_id', buildingId)
          .eq('floor_id', floorId)
          .maybeSingle();

        if (error) {
          console.error('❌ Error fetching floor map from database:', error);
          throw error;
        } else if (data) {
          console.log('✅ Floor map loaded from database');
          return {
            id: data.id,
            buildingId: data.building_id,
            floorId: data.floor_id,
            mapType: data.map_type,
            mapData: data.map_data,
            fileName: data.file_name,
            uploadDate: data.upload_date,
            uploadedBy: data.uploaded_by
          };
        } else {
          console.log('📭 No floor map found in database');
          return null;
        }
      } catch (error) {
        console.error('❌ Database floor map fetch failed:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMaps');
      if (saved) {
        const floorMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        return floorMaps[mapKey] || null;
      }
    } catch (error) {
      console.error('Error loading from localStorage:', error);
    }
    
    return null;
  },

  // Get PDF map for building and floor
  async getPdfMap(buildingId: string, floorId: string): Promise<PdfMapData | null> {
    if (isSupabaseAvailable()) {
      try {
        console.log('📄 Fetching PDF map from database:', { buildingId, floorId });
        
        const { data, error } = await supabase
          .from('pdf_maps')
          .select('*')
          .eq('building_id', buildingId)
          .eq('floor_id', floorId)
          .maybeSingle();

        if (error) {
          console.error('❌ Error fetching PDF map from database:', error);
          throw error;
        } else if (data) {
          console.log('✅ PDF map loaded from database');
          return {
            id: data.id,
            buildingId: data.building_id,
            floorId: data.floor_id,
            pdfUrl: data.pdf_url,
            fileName: data.file_name,
            pageNumber: data.page_number,
            opacity: parseFloat(data.opacity),
            scaleFactor: parseFloat(data.scale_factor),
            offsetX: data.offset_x,
            offsetY: data.offset_y,
            uploadDate: data.upload_date,
            uploadedBy: data.uploaded_by
          };
        } else {
          console.log('📭 No PDF map found in database');
          return null;
        }
      } catch (error) {
        console.error('❌ Database PDF map fetch failed:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorPdfMaps');
      if (saved) {
        const pdfMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        return pdfMaps[mapKey] || null;
      }
    } catch (error) {
      console.error('Error loading PDF map from localStorage:', error);
    }
    
    return null;
  },

  // Save floor map
  async saveFloorMap(floorMap: FloorMapData): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('💾 Saving floor map to database:', {
          buildingId: floorMap.buildingId,
          floorId: floorMap.floorId,
          mapType: floorMap.mapType,
          fileName: floorMap.fileName
        });
        
        const result = await supabase.rpc('save_floor_map', {
          p_building_id: floorMap.buildingId,
          p_floor_id: floorMap.floorId,
          p_map_type: floorMap.mapType,
          p_map_data: floorMap.mapData,
          p_file_name: floorMap.fileName,
          p_uploaded_by: floorMap.uploadedBy
        });

        if (result.error) {
          console.error('❌ Error saving floor map to database:', result.error);
          throw result.error;
        }
        
        if (!result.data?.success) {
          throw new Error(result.data?.error || 'Failed to save floor map');
        }
        
        console.log('✅ Floor map saved to database successfully');
        return;
      } catch (error) {
        console.error('❌ Error saving floor map to database:', error);
        throw error;
      }
    }

    // localStorage fallback with size management
    try {
      const saved = localStorage.getItem('floorMaps');
      const floorMaps = saved ? JSON.parse(saved) : {};
      const mapKey = `${floorMap.buildingId}-${floorMap.floorId}`;
      
      // Store floor map data
      floorMaps[mapKey] = floorMap;
      
      localStorage.setItem('floorMaps', JSON.stringify(floorMaps));
      console.log('✅ Floor map saved to localStorage');
    } catch (error) {
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        throw new Error('Storage quota exceeded. Please use smaller files or connect to Supabase for unlimited storage.');
      }
      console.error('Failed to save to localStorage:', error);
      throw error;
    }
  },

  // Save PDF map
  async savePdfMap(pdfMap: PdfMapData): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('💾 Saving PDF map to database:', {
          buildingId: pdfMap.buildingId,
          floorId: pdfMap.floorId,
          fileName: pdfMap.fileName
        });
        
        const result = await supabase.rpc('save_pdf_map', {
          p_building_id: pdfMap.buildingId,
          p_floor_id: pdfMap.floorId,
          p_pdf_url: pdfMap.pdfUrl,
          p_file_name: pdfMap.fileName,
          p_page_number: pdfMap.pageNumber,
          p_opacity: pdfMap.opacity,
          p_uploaded_by: pdfMap.uploadedBy
        });

        if (result.error) {
          console.error('❌ Error saving PDF map to database:', result.error);
          throw result.error;
        }
        
        if (!result.data?.success) {
          throw new Error(result.data?.error || 'Failed to save PDF map');
        }
        
        console.log('✅ PDF map saved to database successfully');
        return;
      } catch (error) {
        console.error('❌ Error saving PDF map to database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorPdfMaps');
      const pdfMaps = saved ? JSON.parse(saved) : {};
      const mapKey = `${pdfMap.buildingId}-${pdfMap.floorId}`;
      
      pdfMaps[mapKey] = pdfMap;
      localStorage.setItem('floorPdfMaps', JSON.stringify(pdfMaps));
      console.log('✅ PDF map saved to localStorage');
    } catch (error) {
      console.error('❌ Error saving PDF map to localStorage:', error);
      throw error;
    }
  },

  // Delete floor map
  async deleteFloorMap(buildingId: string, floorId: string): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        const { error } = await supabase
          .from('floor_maps')
          .delete()
          .eq('building_id', buildingId)
          .eq('floor_id', floorId);

        if (error) {
          console.error('❌ Error deleting floor map from database:', error);
          throw error;
        }
        console.log('✅ Floor map deleted from database');
        return;
      } catch (error) {
        console.error('❌ Error deleting floor map from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMaps');
      if (saved) {
        const floorMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        delete floorMaps[mapKey];
        localStorage.setItem('floorMaps', JSON.stringify(floorMaps));
      }
      console.log('✅ Floor map deleted from localStorage fallback');
    } catch (error) {
      console.error('❌ Error deleting floor map from localStorage:', error);
      throw error;
    }
  },

  // Delete PDF map
  async deletePdfMap(buildingId: string, floorId: string): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        const { error } = await supabase
          .from('pdf_maps')
          .delete()
          .eq('building_id', buildingId)
          .eq('floor_id', floorId);

        if (error) {
          console.error('❌ Error deleting PDF map from database:', error);
          throw error;
        }
        console.log('✅ PDF map deleted from database');
        return;
      } catch (error) {
        console.error('❌ Error deleting PDF map from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorPdfMaps');
      if (saved) {
        const pdfMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        delete pdfMaps[mapKey];
        localStorage.setItem('floorPdfMaps', JSON.stringify(pdfMaps));
      }
      console.log('✅ PDF map deleted from localStorage fallback');
    } catch (error) {
      console.error('❌ Error deleting PDF map from localStorage:', error);
      throw error;
    }
  },

  // Get zones for floor map
  async getZones(floorMapId: string): Promise<FloorZone[]> {
    if (isSupabaseAvailable()) {
      try {
        console.log('🎯 Fetching zones from database for floor map:', floorMapId);
        
        const { data, error } = await supabase
          .from('floor_zones')
          .select('*')
          .eq('floor_map_id', floorMapId)
          .eq('is_active', true)
          .order('zone_name');

        if (error) {
          console.error('❌ Error fetching zones from database:', error);
          throw error;
        }

        console.log(`✅ Loaded ${data?.length || 0} zones from database`);
        return data?.map(zone => ({
          id: zone.id,
          floorMapId: zone.floor_map_id,
          buildingId: zone.building_id,
          floorId: zone.floor_id,
          name: zone.zone_name,
          color: zone.zone_color,
          svgPath: zone.svg_path,
          coordinates: zone.coordinates || [],
          zoneType: zone.zone_type,
          isHighlighted: zone.is_highlighted,
          isActive: zone.is_active
        })) || [];
      } catch (error) {
        console.error('❌ Error fetching zones from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapZones');
      if (saved) {
        const allZones = JSON.parse(saved);
        return allZones.filter((zone: FloorZone) => zone.floorMapId === floorMapId);
      }
    } catch (error) {
      console.error('Error loading zones from localStorage:', error);
    }
    
    return [];
  },

  // Save zone
  async saveZone(zone: FloorZone): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('💾 Saving zone to database:', zone.name);
        
        const { error } = await supabase
          .from('floor_zones')
          .upsert({
            id: zone.id,
            floor_map_id: zone.floorMapId,
            building_id: zone.buildingId,
            floor_id: zone.floorId,
            zone_name: zone.name,
            zone_color: zone.color,
            svg_path: zone.svgPath,
            coordinates: zone.coordinates,
            zone_type: zone.zoneType,
            is_highlighted: zone.isHighlighted,
            is_active: zone.isActive,
            updated_at: new Date().toISOString()
          });

        if (error) {
          console.error('❌ Error saving zone to database:', error);
          throw error;
        }
        
        console.log('✅ Zone saved to database successfully');
        return;
      } catch (error) {
        console.error('❌ Error saving zone to database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapZones');
      const allZones = saved ? JSON.parse(saved) : [];
      const existingIndex = allZones.findIndex((z: FloorZone) => z.id === zone.id);
      
      if (existingIndex >= 0) {
        allZones[existingIndex] = zone;
      } else {
        allZones.push(zone);
      }
      
      localStorage.setItem('floorMapZones', JSON.stringify(allZones));
    } catch (error) {
      console.error('❌ Error saving zone to localStorage:', error);
      throw error;
    }
  },

  // Delete zone
  async deleteZone(zoneId: string): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('🗑️ Deleting zone from database:', zoneId);
        
        const { error } = await supabase
          .from('floor_zones')
          .delete()
          .eq('id', zoneId);

        if (error) {
          console.error('❌ Error deleting zone from database:', error);
          throw error;
        }
        
        console.log('✅ Zone deleted from database successfully');
        return;
      } catch (error) {
        console.error('❌ Error deleting zone from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapZones');
      if (saved) {
        const allZones = JSON.parse(saved);
        const filteredZones = allZones.filter((z: FloorZone) => z.id !== zoneId);
        localStorage.setItem('floorMapZones', JSON.stringify(filteredZones));
      }
    } catch (error) {
      console.error('❌ Error deleting zone from localStorage:', error);
      throw error;
    }
  },

  // Get pins for floor map
  async getPins(floorMapId: string): Promise<WorkstationPin[]> {
    if (isSupabaseAvailable()) {
      try {
        console.log('📍 Fetching pins from database for floor map:', floorMapId);
        
        const { data, error } = await supabase
          .from('workstation_pins')
          .select('*')
          .eq('floor_map_id', floorMapId)
          .eq('is_visible', true)
          .order('created_at');

        if (error) {
          console.error('❌ Error fetching pins from database:', error);
          throw error;
        }

        console.log(`✅ Loaded ${data?.length || 0} pins from database`);
        return data?.map(pin => ({
          id: pin.id,
          floorMapId: pin.floor_map_id,
          workstationId: pin.workstation_id,
          x: pin.x_position,
          y: pin.y_position,
          color: pin.pin_color,
          size: pin.pin_size,
          label: pin.label,
          isVisible: pin.is_visible
        })) || [];
      } catch (error) {
        console.error('❌ Error fetching pins from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapPins');
      if (saved) {
        const allPins = JSON.parse(saved);
        return allPins.filter((pin: WorkstationPin) => pin.floorMapId === floorMapId);
      }
    } catch (error) {
      console.error('Error loading pins from localStorage:', error);
    }
    
    return [];
  },

  // Save pin
  async savePin(pin: WorkstationPin): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('📍 Saving pin to database:', {
          floorMapId: pin.floorMapId,
          workstationId: pin.workstationId,
          position: { x: pin.x, y: pin.y }
        });
        
        const result = await supabase.rpc('save_workstation_pin', {
          p_floor_map_id: pin.floorMapId,
          p_workstation_id: pin.workstationId,
          p_x_position: Math.round(pin.x),
          p_y_position: Math.round(pin.y),
          p_pin_color: pin.color,
          p_pin_size: Math.round(pin.size),
          p_label: pin.label
        });

        if (result.error) {
          console.error('❌ Error saving pin to database:', result.error);
          throw result.error;
        }
        
        if (!result.data?.success) {
          throw new Error(result.data?.error || 'Failed to save pin');
        }
        
        console.log('✅ Pin saved to database successfully');
        return;
      } catch (error) {
        console.error('❌ Error saving pin to database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapPins');
      const allPins = saved ? JSON.parse(saved) : [];
      const existingIndex = allPins.findIndex((p: WorkstationPin) => p.id === pin.id);
      
      if (existingIndex >= 0) {
        allPins[existingIndex] = pin;
      } else {
        allPins.push(pin);
      }
      
      localStorage.setItem('floorMapPins', JSON.stringify(allPins));
    } catch (error) {
      console.error('❌ Error saving pin to localStorage:', error);
      throw error;
    }
  },

  // Delete pin
  async deletePin(pinId: string): Promise<void> {
    if (isSupabaseAvailable()) {
      try {
        console.log('🗑️ Deleting pin from database:', pinId);
        
        const { error } = await supabase
          .from('workstation_pins')
          .delete()
          .eq('id', pinId);

        if (error) {
          console.error('❌ Error deleting pin from database:', error);
          throw error;
        }
        
        console.log('✅ Pin deleted from database successfully');
        return;
      } catch (error) {
        console.error('❌ Error deleting pin from database:', error);
        throw error;
      }
    }

    // localStorage fallback
    try {
      const saved = localStorage.getItem('floorMapPins');
      if (saved) {
        const allPins = JSON.parse(saved);
        const filteredPins = allPins.filter((p: WorkstationPin) => p.id !== pinId);
        localStorage.setItem('floorMapPins', JSON.stringify(filteredPins));
      }
    } catch (error) {
      console.error('❌ Error deleting pin from localStorage:', error);
      throw error;
    }
  },

  // Get floor map statistics
  async getFloorMapStats(buildingId?: string, floorId?: string): Promise<Array<{
    buildingId: string;
    floorId: string;
    hasFloorMap: boolean;
    hasPdfOverlay: boolean;
    zoneCount: number;
    pinCount: number;
    lastUpdated: string;
  }>> {
    if (isSupabaseAvailable()) {
      try {
        console.log('📊 Fetching floor map statistics from database');
        
        const { data, error } = await supabase.rpc('get_floor_map_stats', {
          p_building_id: buildingId || null,
          p_floor_id: floorId || null
        });

        if (error) {
          console.error('❌ Error fetching floor map stats:', error);
          throw error;
        }

        return (data || []).map((row: any) => ({
          buildingId: row.building_id,
          floorId: row.floor_id,
          hasFloorMap: row.has_floor_map,
          hasPdfOverlay: row.has_pdf_overlay,
          zoneCount: parseInt(row.zone_count) || 0,
          pinCount: parseInt(row.pin_count) || 0,
          lastUpdated: row.last_updated
        }));
      } catch (error) {
        console.error('❌ Error fetching floor map stats:', error);
        throw error;
      }
    }

    // localStorage fallback - basic stats
    try {
      const floorMaps = JSON.parse(localStorage.getItem('floorMaps') || '{}');
      const pdfMaps = JSON.parse(localStorage.getItem('floorPdfMaps') || '{}');
      const zones = JSON.parse(localStorage.getItem('floorMapZones') || '[]');
      const pins = JSON.parse(localStorage.getItem('floorMapPins') || '[]');
      
      const stats: any[] = [];
      const processedKeys = new Set<string>();
      
      // Process floor maps
      Object.entries(floorMaps).forEach(([key, map]: [string, any]) => {
        const [bId, fId] = key.split('-');
        if ((!buildingId || bId === buildingId) && (!floorId || fId === floorId)) {
          const mapZones = zones.filter((z: any) => z.floorMapId === map.id);
          const mapPins = pins.filter((p: any) => p.floorMapId === map.id);
          
          stats.push({
            buildingId: bId,
            floorId: fId,
            hasFloorMap: true,
            hasPdfOverlay: !!pdfMaps[key],
            zoneCount: mapZones.length,
            pinCount: mapPins.length,
            lastUpdated: map.uploadDate
          });
          processedKeys.add(key);
        }
      });
      
      // Process PDF-only maps
      Object.entries(pdfMaps).forEach(([key, map]: [string, any]) => {
        if (!processedKeys.has(key)) {
          const [bId, fId] = key.split('-');
          if ((!buildingId || bId === buildingId) && (!floorId || fId === floorId)) {
            stats.push({
              buildingId: bId,
              floorId: fId,
              hasFloorMap: false,
              hasPdfOverlay: true,
              zoneCount: 0,
              pinCount: 0,
              lastUpdated: map.uploadDate
            });
          }
        }
      });
      
      return stats;
    } catch (error) {
      console.error('❌ Error calculating localStorage stats:', error);
      return [];
    }
  },

  // Cleanup orphaned data
  async cleanupOrphanedData(): Promise<{ success: boolean; message: string; deletedCount: number }> {
    if (isSupabaseAvailable()) {
      try {
        console.log('🧹 Cleaning up orphaned floor map data...');
        
        const result = await supabase.rpc('cleanup_orphaned_pins');
        
        if (result.error) {
          throw result.error;
        }
        
        return {
          success: true,
          message: 'Orphaned data cleaned up successfully',
          deletedCount: result.data?.deleted_count || 0
        };
      } catch (error) {
        console.error('❌ Error cleaning up orphaned data:', error);
        throw error;
      }
    }

    return {
      success: false,
      message: 'Database not available for cleanup',
      deletedCount: 0
    };
  }
};

/**
 * Utility functions for UUID validation and generation
 */
export function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Helper function to convert file to base64 data URL
 */
export const convertFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as base64'));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
};

/**
 * Helper function to get supported file types for file input
 */
export const getSupportedImageTypes = (): string => {
  return 'image/svg+xml,image/png,application/pdf';
};

/**
 * Helper function to validate uploaded file type
 */
export const validateImageFileType = (file: File): { isValid: boolean; mapType?: string; error?: string } => {
  const validTypes = ['image/svg+xml', 'image/png', 'application/pdf'];
  
  if (!validTypes.includes(file.type)) {
    return {
      isValid: false,
      error: 'Please upload an SVG, PNG, or PDF file.'
    };
  }
  
  // Determine map type based on file type
  let mapType: string;
  if (file.type === 'image/svg+xml') {
    mapType = 'svg';
  } else if (file.type === 'image/png') {
    mapType = 'png';
  } else if (file.type === 'application/pdf') {
    mapType = 'pdf';
  } else {
    return {
      isValid: false,
      error: 'Unsupported file type.'
    };
  }
  
  return {
    isValid: true,
    mapType
  };
};