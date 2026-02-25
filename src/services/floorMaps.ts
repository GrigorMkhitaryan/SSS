import { supabase, isSupabaseAvailable } from '../lib/database';

export type FloorMap = {
  id: string;
  building_id: string;
  floor_id: string;
  map_type: string;
  map_data: string;
  file_name: string;
  upload_date: string;
  uploaded_by: string;
  is_active: boolean;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
};

export type PdfMap = {
  id: string;
  building_id: string;
  floor_id: string;
  pdf_url: string;
  file_name: string;
  page_number: number;
  opacity: number;
  scale_factor: number;
  offset_x: number;
  offset_y: number;
  upload_date: string;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
};

export type FloorZone = {
  id: string;
  floor_map_id: string;
  building_id: string;
  floor_id: string;
  zone_name: string;
  zone_color: string;
  svg_path?: string;
  coordinates: Array<{x: number; y: number}>;
  zone_type: string;
  is_highlighted: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type WorkstationPin = {
  id: string;
  floor_map_id: string;
  workstation_id?: string;
  x_position: number;
  y_position: number;
  pin_color: string;
  pin_size: number;
  label?: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
};

/**
 * Get floor map by building and floor ID
 */
export async function getFloorMap(
  buildingId: string,
  floorId: string
): Promise<FloorMap | null> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for floor map - checking localStorage');
    
    try {
      const saved = localStorage.getItem('floorMaps');
      if (saved) {
        const floorMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        return floorMaps[mapKey] || null;
      }
    } catch (error) {
      console.error('Error loading floor map from localStorage:', error);
    }
    
    return null;
  }

  try {
    console.log('🗺️ Fetching floor map from database:', { buildingId, floorId });
    
    const { data, error } = await supabase
      .from('floor_maps')
      .select('*')
      .eq('building_id', buildingId)
      .eq('floor_id', floorId)
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      console.error('❌ Error fetching floor map from database:', error);
      throw error;
    }

    if (data) {
      console.log('✅ Floor map loaded from database');
      return {
        id: data.id,
        building_id: data.building_id,
        floor_id: data.floor_id,
        map_type: data.map_type,
        map_data: data.map_data,
        file_name: data.file_name,
        upload_date: data.upload_date,
        uploaded_by: data.uploaded_by,
        is_active: data.is_active,
        metadata: data.metadata || {},
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    }

    console.log('📭 No floor map found in database');
    return null;
  } catch (error) {
    console.error('❌ Floor map fetch failed:', error);
    throw error;
  }
}

/**
 * Get PDF map by building and floor ID
 */
export async function getPdfMap(
  buildingId: string,
  floorId: string
): Promise<PdfMap | null> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for PDF map - checking localStorage');
    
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
  }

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
    }

    if (data) {
      console.log('✅ PDF map loaded from database');
      return {
        id: data.id,
        building_id: data.building_id,
        floor_id: data.floor_id,
        pdf_url: data.pdf_url,
        file_name: data.file_name,
        page_number: data.page_number,
        opacity: parseFloat(data.opacity),
        scale_factor: parseFloat(data.scale_factor),
        offset_x: data.offset_x,
        offset_y: data.offset_y,
        upload_date: data.upload_date,
        uploaded_by: data.uploaded_by,
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    }

    console.log('📭 No PDF map found in database');
    return null;
  } catch (error) {
    console.error('❌ PDF map fetch failed:', error);
    throw error;
  }
}

/**
 * Save floor map to database
 */
export async function saveFloorMap(floorMap: {
  buildingId: string;
  floorId: string;
  mapType: string;
  mapData: string;
  fileName: string;
  uploadedBy: string;
}): Promise<FloorMap> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available - saving to localStorage');
    
    try {
      const saved = localStorage.getItem('floorMaps');
      const floorMaps = saved ? JSON.parse(saved) : {};
      const mapKey = `${floorMap.buildingId}-${floorMap.floorId}`;
      
      const newMap: FloorMap = {
        id: `map-${Date.now()}`,
        building_id: floorMap.buildingId,
        floor_id: floorMap.floorId,
        map_type: floorMap.mapType,
        map_data: floorMap.mapData,
        file_name: floorMap.fileName,
        upload_date: new Date().toISOString(),
        uploaded_by: floorMap.uploadedBy,
        is_active: true,
        metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      floorMaps[mapKey] = newMap;
      localStorage.setItem('floorMaps', JSON.stringify(floorMaps));
      console.log('✅ Floor map saved to localStorage');
      return newMap;
    } catch (error) {
      console.error('❌ Error saving floor map to localStorage:', error);
      throw error;
    }
  }

  try {
    console.log('💾 Saving floor map to database:', {
      buildingId: floorMap.buildingId,
      floorId: floorMap.floorId,
      mapType: floorMap.mapType,
      fileName: floorMap.fileName
    });

    // Use RPC function to save floor map (bypasses RLS)
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_floor_map', {
      p_building_id: floorMap.buildingId,
      p_floor_id: floorMap.floorId,
      p_map_type: floorMap.mapType,
      p_map_data: floorMap.mapData,
      p_file_name: floorMap.fileName,
      p_uploaded_by: floorMap.uploadedBy
    });

    if (rpcError) {
      console.error('❌ Error saving floor map to database:', rpcError);
      throw rpcError;
    }

    if (!rpcData?.success) {
      throw new Error(rpcData?.error || 'Failed to save floor map');
    }

    console.log('✅ Floor map saved to database successfully');

    // Try to fetch the saved map to return full data
    const { data, error } = await supabase
      .from('floor_maps')
      .select('*')
      .eq('building_id', floorMap.buildingId)
      .eq('floor_id', floorMap.floorId)
      .maybeSingle();

    // If we can fetch it, return the full record
    if (!error && data) {
      return {
        id: data.id,
        building_id: data.building_id,
        floor_id: data.floor_id,
        map_type: data.map_type,
        map_data: data.map_data,
        file_name: data.file_name,
        upload_date: data.upload_date,
        uploaded_by: data.uploaded_by,
        is_active: data.is_active,
        metadata: data.metadata || {},
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    }

    // If we can't fetch it (RLS blocking), construct from RPC response and input
    console.log('⚠️ Could not fetch saved floor map, constructing from RPC response');
    const now = new Date().toISOString();
    return {
      id: rpcData.map_id,
      building_id: floorMap.buildingId,
      floor_id: floorMap.floorId,
      map_type: floorMap.mapType,
      map_data: floorMap.mapData,
      file_name: floorMap.fileName,
      upload_date: now,
      uploaded_by: floorMap.uploadedBy,
      is_active: true,
      metadata: {},
      created_at: now,
      updated_at: now
    };
  } catch (error) {
    console.error('❌ Error saving floor map to database:', error);
    throw error;
  }
}

/**
 * Save PDF map to database
 */
export async function savePdfMap(pdfMap: {
  buildingId: string;
  floorId: string;
  pdfUrl: string;
  fileName: string;
  pageNumber: number;
  opacity: number;
  uploadedBy: string;
}): Promise<PdfMap> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available - saving PDF to localStorage');
    
    try {
      const saved = localStorage.getItem('floorPdfMaps');
      const pdfMaps = saved ? JSON.parse(saved) : {};
      const mapKey = `${pdfMap.buildingId}-${pdfMap.floorId}`;
      
      const newPdfMap: PdfMap = {
        id: `pdf-${Date.now()}`,
        building_id: pdfMap.buildingId,
        floor_id: pdfMap.floorId,
        pdf_url: pdfMap.pdfUrl,
        file_name: pdfMap.fileName,
        page_number: pdfMap.pageNumber,
        opacity: pdfMap.opacity,
        scale_factor: 1.0,
        offset_x: 0,
        offset_y: 0,
        upload_date: new Date().toISOString(),
        uploaded_by: pdfMap.uploadedBy,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      pdfMaps[mapKey] = newPdfMap;
      localStorage.setItem('floorPdfMaps', JSON.stringify(pdfMaps));
      console.log('✅ PDF map saved to localStorage');
      return newPdfMap;
    } catch (error) {
      console.error('❌ Error saving PDF map to localStorage:', error);
      throw error;
    }
  }

  try {
    console.log('💾 Saving PDF map to database:', {
      buildingId: pdfMap.buildingId,
      floorId: pdfMap.floorId,
      fileName: pdfMap.fileName
    });

    // Use RPC function to save PDF map (bypasses RLS)
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_pdf_map', {
      p_building_id: pdfMap.buildingId,
      p_floor_id: pdfMap.floorId,
      p_pdf_url: pdfMap.pdfUrl,
      p_file_name: pdfMap.fileName,
      p_page_number: pdfMap.pageNumber,
      p_opacity: pdfMap.opacity,
      p_uploaded_by: pdfMap.uploadedBy
    });

    if (rpcError) {
      console.error('❌ Error saving PDF map to database:', rpcError);
      throw rpcError;
    }

    if (!rpcData?.success) {
      throw new Error(rpcData?.error || 'Failed to save PDF map');
    }

    console.log('✅ PDF map saved to database successfully');

    // Try to fetch the saved map to return full data
    const { data, error } = await supabase
      .from('pdf_maps')
      .select('*')
      .eq('building_id', pdfMap.buildingId)
      .eq('floor_id', pdfMap.floorId)
      .maybeSingle();

    // If we can fetch it, return the full record
    if (!error && data) {
      return {
        id: data.id,
        building_id: data.building_id,
        floor_id: data.floor_id,
        pdf_url: data.pdf_url,
        file_name: data.file_name,
        page_number: data.page_number,
        opacity: parseFloat(data.opacity),
        scale_factor: parseFloat(data.scale_factor),
        offset_x: data.offset_x,
        offset_y: data.offset_y,
        upload_date: data.upload_date,
        uploaded_by: data.uploaded_by,
        created_at: data.created_at,
        updated_at: data.updated_at
      };
    }

    // If we can't fetch it (RLS blocking), construct from RPC response and input
    console.log('⚠️ Could not fetch saved PDF map, constructing from RPC response');
    const now = new Date().toISOString();
    return {
      id: rpcData.map_id,
      building_id: pdfMap.buildingId,
      floor_id: pdfMap.floorId,
      pdf_url: pdfMap.pdfUrl,
      file_name: pdfMap.fileName,
      page_number: pdfMap.pageNumber,
      opacity: pdfMap.opacity,
      scale_factor: 1.0,
      offset_x: 0,
      offset_y: 0,
      upload_date: now,
      uploaded_by: pdfMap.uploadedBy,
      created_at: now,
      updated_at: now
    };
  } catch (error) {
    console.error('❌ Error saving PDF map to database:', error);
    throw error;
  }
}

/**
 * Get zones for a floor map
 */
export async function getFloorMapZones(floorMapId: string): Promise<FloorZone[]> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for zones - checking localStorage');
    
    try {
      const saved = localStorage.getItem('floorMapZones');
      if (saved) {
        const allZones = JSON.parse(saved);
        return allZones.filter((zone: FloorZone) => zone.floor_map_id === floorMapId);
      }
    } catch (error) {
      console.error('Error loading zones from localStorage:', error);
    }
    
    return [];
  }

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
    return data || [];
  } catch (error) {
    console.error('❌ Error fetching zones from database:', error);
    throw error;
  }
}

/**
 * Get workstation pins for a floor map
 */
export async function getWorkstationPins(floorMapId: string): Promise<WorkstationPin[]> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for pins - checking localStorage');
    
    try {
      const saved = localStorage.getItem('floorMapPins');
      if (saved) {
        const allPins = JSON.parse(saved);
        return allPins.filter((pin: WorkstationPin) => pin.floor_map_id === floorMapId);
      }
    } catch (error) {
      console.error('Error loading pins from localStorage:', error);
    }
    
    return [];
  }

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
    return data || [];
  } catch (error) {
    console.error('❌ Error fetching pins from database:', error);
    throw error;
  }
}

/**
 * Get floor map statistics
 */
export async function getFloorMapStats(
  buildingId?: string, 
  floorId?: string
): Promise<Array<{
  building_id: string;
  floor_id: string;
  has_floor_map: boolean;
  has_pdf_overlay: boolean;
  zone_count: number;
  pin_count: number;
  last_updated: string;
}>> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for floor map stats');
    return [];
  }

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
      building_id: row.building_id,
      floor_id: row.floor_id,
      has_floor_map: row.has_floor_map,
      has_pdf_overlay: row.has_pdf_overlay,
      zone_count: parseInt(row.zone_count) || 0,
      pin_count: parseInt(row.pin_count) || 0,
      last_updated: row.last_updated
    }));
  } catch (error) {
    console.error('❌ Error fetching floor map stats:', error);
    throw error;
  }
}

/**
 * Delete floor map
 */
export async function deleteFloorMap(buildingId: string, floorId: string): Promise<void> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available - deleting from localStorage');
    
    try {
      const saved = localStorage.getItem('floorMaps');
      if (saved) {
        const floorMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        delete floorMaps[mapKey];
        localStorage.setItem('floorMaps', JSON.stringify(floorMaps));
      }
      console.log('✅ Floor map deleted from localStorage');
      return;
    } catch (error) {
      console.error('❌ Error deleting floor map from localStorage:', error);
      throw error;
    }
  }

  try {
    console.log('🗑️ Deleting floor map from database:', { buildingId, floorId });

    // Use RPC function to delete floor map (bypasses RLS)
    const { data, error } = await supabase.rpc('delete_floor_map', {
      p_building_id: buildingId,
      p_floor_id: floorId
    });

    if (error) {
      console.error('❌ Error deleting floor map from database:', error);
      throw error;
    }

    if (!data?.success) {
      throw new Error(data?.error || 'Failed to delete floor map');
    }

    console.log('✅ Floor map deleted from database successfully');
  } catch (error) {
    console.error('❌ Error deleting floor map from database:', error);
    throw error;
  }
}

/**
 * Delete PDF map
 */
export async function deletePdfMap(buildingId: string, floorId: string): Promise<void> {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available - deleting PDF from localStorage');
    
    try {
      const saved = localStorage.getItem('floorPdfMaps');
      if (saved) {
        const pdfMaps = JSON.parse(saved);
        const mapKey = `${buildingId}-${floorId}`;
        delete pdfMaps[mapKey];
        localStorage.setItem('floorPdfMaps', JSON.stringify(pdfMaps));
      }
      console.log('✅ PDF map deleted from localStorage');
      return;
    } catch (error) {
      console.error('❌ Error deleting PDF map from localStorage:', error);
      throw error;
    }
  }

  try {
    console.log('🗑️ Deleting PDF map from database:', { buildingId, floorId });

    // Use RPC function to delete PDF map (bypasses RLS)
    const { data, error } = await supabase.rpc('delete_pdf_map', {
      p_building_id: buildingId,
      p_floor_id: floorId
    });

    if (error) {
      console.error('❌ Error deleting PDF map from database:', error);
      throw error;
    }

    if (!data?.success) {
      throw new Error(data?.error || 'Failed to delete PDF map');
    }

    console.log('✅ PDF map deleted from database successfully');
  } catch (error) {
    console.error('❌ Error deleting PDF map from database:', error);
    throw error;
  }
}