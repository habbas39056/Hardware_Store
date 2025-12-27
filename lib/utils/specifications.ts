/**
 * Utility functions for handling product specifications in JSONB format
 */

// Type definitions for specifications
export interface HardwareSpecs {
  units?: {
    primary_unit?: string;
    bulk_unit?: string;
    ratio?: number;
  };
}

export interface WoodenSheetSpecs {
  dimensions?: {
    thickness?: number;
    size?: string;
  };
  grading?: 'A' | 'B' | 'C';
  front_side?: {
    image_url?: string;
    lamination?: boolean;
    veneering?: boolean;
    color?: string;
    finish?: string;
  };
  back_side?: {
    image_url?: string;
    lamination?: boolean;
    veneering?: boolean;
    color?: string;
    finish?: string;
  };
}

export interface ProductSpecifications {
  units?: {
    primary_unit?: string;
    bulk_unit?: string;
    ratio?: number;
  };
  dimensions?: {
    thickness?: number;
    size?: string;
  };
  grading?: 'A' | 'B' | 'C';
  front_side?: {
    image_url?: string;
    lamination?: boolean;
    veneering?: boolean;
    color?: string;
    finish?: string;
  };
  back_side?: {
    image_url?: string;
    lamination?: boolean;
    veneering?: boolean;
    color?: string;
    finish?: string;
  };
}

/**
 * Parse specifications from JSONB string to object
 */
export function parseSpecifications(specs: string | null | undefined): ProductSpecifications | null {
  if (!specs) {
    return null;
  }

  try {
    if (typeof specs === 'string') {
      return JSON.parse(specs);
    }
    return specs as ProductSpecifications;
  } catch (error) {
    console.error('Error parsing specifications:', error);
    return null;
  }
}

/**
 * Stringify specifications object to JSONB string
 */
export function stringifySpecifications(specs: ProductSpecifications | null | undefined): string | null {
  if (!specs) {
    return null;
  }

  try {
    return JSON.stringify(specs);
  } catch (error) {
    console.error('Error stringifying specifications:', error);
    return null;
  }
}

/**
 * Validate specifications for hardware items
 */
export function validateHardwareSpecs(specs: ProductSpecifications | null | undefined): boolean {
  if (!specs) {
    return true; // Empty specs are valid for hardware items
  }

  // Hardware items should not have wooden sheet specific fields
  const hasWoodenSheetFields = specs.dimensions || specs.grading || specs.front_side || specs.back_side;

  if (hasWoodenSheetFields) {
    return false;
  }

  // Validate units if present
  if (specs.units) {
    const { primary_unit, bulk_unit, ratio } = specs.units;

    if (primary_unit && typeof primary_unit !== 'string') {
      return false;
    }

    if (bulk_unit && typeof bulk_unit !== 'string') {
      return false;
    }

    if (ratio !== undefined && typeof ratio !== 'number') {
      return false;
    }
  }

  return true;
}

/**
 * Validate specifications for wooden sheet items
 */
export function validateWoodenSheetSpecs(specs: ProductSpecifications | null | undefined): boolean {
  if (!specs) {
    return false; // Wooden sheets must have specifications
  }

  // Wooden sheets should not have hardware specific fields only
  // (but they can have units field as well)

  // Validate dimensions if present
  if (specs.dimensions) {
    const { thickness, size } = specs.dimensions;

    if (thickness !== undefined && (typeof thickness !== 'number' || thickness <= 0)) {
      return false;
    }

    if (size !== undefined && typeof size !== 'string') {
      return false;
    }
  }

  // Validate grading if present
  if (specs.grading) {
    const validGrades = ['A', 'B', 'C'];
    if (!validGrades.includes(specs.grading)) {
      return false;
    }
  }

  // Validate front side if present
  if (specs.front_side) {
    const { image_url, lamination, veneering, color, finish } = specs.front_side;

    if (image_url && typeof image_url !== 'string') {
      return false;
    }

    if (lamination !== undefined && typeof lamination !== 'boolean') {
      return false;
    }

    if (veneering !== undefined && typeof veneering !== 'boolean') {
      return false;
    }

    if (color !== undefined && typeof color !== 'string') {
      return false;
    }

    if (finish !== undefined && typeof finish !== 'string') {
      return false;
    }
  }

  // Validate back side if present
  if (specs.back_side) {
    const { image_url, lamination, veneering, color, finish } = specs.back_side;

    if (image_url && typeof image_url !== 'string') {
      return false;
    }

    if (lamination !== undefined && typeof lamination !== 'boolean') {
      return false;
    }

    if (veneering !== undefined && typeof veneering !== 'boolean') {
      return false;
    }

    if (color !== undefined && typeof color !== 'string') {
      return false;
    }

    if (finish !== undefined && typeof finish !== 'string') {
      return false;
    }
  }

  return true;
}

/**
 * Get the type of product based on specifications
 */
export function getProductTypeFromSpecs(specs: ProductSpecifications | null | undefined): 'hardware' | 'wooden_sheet' | null {
  if (!specs) {
    return null;
  }

  // If it has wooden sheet specific fields, it's a wooden sheet
  if (specs.dimensions || specs.grading || specs.front_side || specs.back_side) {
    return 'wooden_sheet';
  }

  // If it only has hardware fields, it's hardware
  if (specs.units) {
    return 'hardware';
  }

  // If it has no recognizable fields, we can't determine
  return null;
}

/**
 * Create default specifications for hardware items
 */
export function createDefaultHardwareSpecs(): HardwareSpecs {
  return {
    units: {
      primary_unit: 'pcs',
      bulk_unit: '',
      ratio: 1,
    },
  };
}

/**
 * Create default specifications for wooden sheet items
 */
export function createDefaultWoodenSheetSpecs(): WoodenSheetSpecs {
  return {
    dimensions: {
      thickness: 18, // mm
      size: '4x8 feet',
    },
    grading: 'A',
    front_side: {
      image_url: '',
      lamination: false,
      veneering: false,
      color: '',
      finish: '',
    },
    back_side: {
      image_url: '',
      lamination: false,
      veneering: false,
      color: '',
      finish: '',
    },
  };
}