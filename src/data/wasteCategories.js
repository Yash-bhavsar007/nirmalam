/**
 * Standard Municipal Solid Waste Categories and Classification Types
 */
export const WASTE_CATEGORIES = [
  {
    groupId: 'household',
    groupName: 'Household & Organic Waste',
    types: [
      { id: 'Household Garbage', name: 'Household Garbage' },
      { id: 'Organic Waste', name: 'Organic / Wet Kitchen Waste' },
      { id: 'Plastic Waste', name: 'Plastic Waste' },
      { id: 'Paper & Cardboard', name: 'Paper & Cardboard' },
      { id: 'Garden Waste', name: 'Garden Waste & Leaves' }
    ]
  },
  {
    groupId: 'recyclables',
    groupName: 'Recyclables & Dry Waste',
    types: [
      { id: 'Metal & Cans', name: 'Metal & Scrap Cans' },
      { id: 'Glass & Bottles', name: 'Glass & Bottles' },
      { id: 'E-Waste', name: 'Electronic Waste (E-Waste)' },
      { id: 'Textile & Clothes', name: 'Textile & Clothes' }
    ]
  },
  {
    groupId: 'special',
    groupName: 'Special & Hazardous Waste',
    types: [
      { id: 'Construction Debris', name: 'Construction & Demolition Debris' },
      { id: 'Hazardous Waste', name: 'Hazardous / Chemical Waste' },
      { id: 'Sanitary Waste', name: 'Sanitary & Medical Waste' },
      { id: 'Bulky Waste', name: 'Bulky Items & Furniture' },
      { id: 'Animal Carcass', name: 'Dead Animal / Carcass' },
      { id: 'Other', name: 'Other Waste' }
    ]
  }
];

export const ALL_WASTE_TYPES = WASTE_CATEGORIES.flatMap(cat => cat.types);
