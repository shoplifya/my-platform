interface FieldDefault {
  fieldName: string;
  fieldLabel: string;
  fieldType: string;
  isRequired?: boolean;
  options?: Array<{ value: string; label: string }>;
  sortOrder?: number;
}

interface StoreTypeDefault {
  categories: string[];
  fields: FieldDefault[];
}

export const STORE_TYPE_DEFAULTS: Record<string, StoreTypeDefault> = {
  restaurant: {
    categories: ['Appetizers', 'Main Course', 'Desserts', 'Drinks', 'Specials'],
    fields: [
      { fieldName: 'preparationTime', fieldLabel: 'Preparation Time (min)', fieldType: 'number', sortOrder: 0 },
      { fieldName: 'calories', fieldLabel: 'Calories', fieldType: 'number', sortOrder: 1 },
      { fieldName: 'allergens', fieldLabel: 'Allergens', fieldType: 'multi_select', sortOrder: 2, options: [
        { value: 'gluten', label: 'Gluten' },
        { value: 'dairy', label: 'Dairy' },
        { value: 'nuts', label: 'Nuts' },
        { value: 'eggs', label: 'Eggs' },
        { value: 'soy', label: 'Soy' },
        { value: 'shellfish', label: 'Shellfish' },
      ]},
      { fieldName: 'isVegetarian', fieldLabel: 'Vegetarian', fieldType: 'boolean', sortOrder: 3 },
      { fieldName: 'isVegan', fieldLabel: 'Vegan', fieldType: 'boolean', sortOrder: 4 },
      { fieldName: 'spiceLevel', fieldLabel: 'Spice Level', fieldType: 'select', sortOrder: 5, options: [
        { value: 'mild', label: 'Mild' },
        { value: 'medium', label: 'Medium' },
        { value: 'hot', label: 'Hot' },
        { value: 'extra_hot', label: 'Extra Hot' },
      ]},
    ],
  },

  real_estate: {
    categories: ['For Sale', 'For Rent', 'Commercial', 'Land', 'New Development'],
    fields: [
      { fieldName: 'propertyType', fieldLabel: 'Property Type', fieldType: 'select', isRequired: true, sortOrder: 0, options: [
        { value: 'house', label: 'House' },
        { value: 'apartment', label: 'Apartment' },
        { value: 'villa', label: 'Villa' },
        { value: 'townhouse', label: 'Townhouse' },
        { value: 'studio', label: 'Studio' },
        { value: 'penthouse', label: 'Penthouse' },
      ]},
      { fieldName: 'bedrooms', fieldLabel: 'Bedrooms', fieldType: 'number', isRequired: true, sortOrder: 1 },
      { fieldName: 'bathrooms', fieldLabel: 'Bathrooms', fieldType: 'number', isRequired: true, sortOrder: 2 },
      { fieldName: 'area', fieldLabel: 'Area (sq ft)', fieldType: 'number', isRequired: true, sortOrder: 3 },
      { fieldName: 'yearBuilt', fieldLabel: 'Year Built', fieldType: 'number', sortOrder: 4 },
      { fieldName: 'parking', fieldLabel: 'Parking Available', fieldType: 'boolean', sortOrder: 5 },
      { fieldName: 'furnished', fieldLabel: 'Furnished', fieldType: 'select', sortOrder: 6, options: [
        { value: 'furnished', label: 'Furnished' },
        { value: 'semi', label: 'Semi-Furnished' },
        { value: 'unfurnished', label: 'Unfurnished' },
      ]},
      { fieldName: 'location', fieldLabel: 'Location/Address', fieldType: 'text', isRequired: true, sortOrder: 7 },
    ],
  },

  ecommerce: {
    categories: ['New Arrivals', 'Best Sellers', 'Sale', 'Featured'],
    fields: [
      { fieldName: 'brand', fieldLabel: 'Brand', fieldType: 'text', sortOrder: 0 },
      { fieldName: 'material', fieldLabel: 'Material', fieldType: 'text', sortOrder: 1 },
      { fieldName: 'weight', fieldLabel: 'Weight (kg)', fieldType: 'number', sortOrder: 2 },
      { fieldName: 'dimensions', fieldLabel: 'Dimensions', fieldType: 'text', sortOrder: 3 },
      { fieldName: 'warranty', fieldLabel: 'Warranty', fieldType: 'text', sortOrder: 4 },
    ],
  },

  hospital: {
    categories: ['General Medicine', 'Cardiology', 'Orthopedics', 'Pediatrics', 'Dental', 'Ophthalmology'],
    fields: [
      { fieldName: 'specialization', fieldLabel: 'Specialization', fieldType: 'text', isRequired: true, sortOrder: 0 },
      { fieldName: 'consultationFee', fieldLabel: 'Consultation Fee', fieldType: 'number', isRequired: true, sortOrder: 1 },
      { fieldName: 'availableDays', fieldLabel: 'Available Days', fieldType: 'multi_select', sortOrder: 2, options: [
        { value: 'mon', label: 'Monday' },
        { value: 'tue', label: 'Tuesday' },
        { value: 'wed', label: 'Wednesday' },
        { value: 'thu', label: 'Thursday' },
        { value: 'fri', label: 'Friday' },
        { value: 'sat', label: 'Saturday' },
        { value: 'sun', label: 'Sunday' },
      ]},
      { fieldName: 'experience', fieldLabel: 'Years of Experience', fieldType: 'number', sortOrder: 3 },
      { fieldName: 'qualification', fieldLabel: 'Qualification', fieldType: 'text', sortOrder: 4 },
    ],
  },

  school: {
    categories: ['Primary', 'Secondary', 'Higher Education', 'Professional', 'Online Courses'],
    fields: [
      { fieldName: 'duration', fieldLabel: 'Duration', fieldType: 'text', isRequired: true, sortOrder: 0 },
      { fieldName: 'instructor', fieldLabel: 'Instructor', fieldType: 'text', sortOrder: 1 },
      { fieldName: 'maxStudents', fieldLabel: 'Max Students', fieldType: 'number', sortOrder: 2 },
      { fieldName: 'level', fieldLabel: 'Level', fieldType: 'select', sortOrder: 3, options: [
        { value: 'beginner', label: 'Beginner' },
        { value: 'intermediate', label: 'Intermediate' },
        { value: 'advanced', label: 'Advanced' },
      ]},
      { fieldName: 'prerequisites', fieldLabel: 'Prerequisites', fieldType: 'text', sortOrder: 4 },
      { fieldName: 'certificate', fieldLabel: 'Certificate Provided', fieldType: 'boolean', sortOrder: 5 },
    ],
  },

  booking: {
    categories: ['Consultation', 'Service', 'Event', 'Venue', 'Equipment'],
    fields: [
      { fieldName: 'duration', fieldLabel: 'Duration (minutes)', fieldType: 'number', isRequired: true, sortOrder: 0 },
      { fieldName: 'capacity', fieldLabel: 'Capacity', fieldType: 'number', sortOrder: 1 },
      { fieldName: 'location', fieldLabel: 'Location', fieldType: 'text', sortOrder: 2 },
      { fieldName: 'cancellationPolicy', fieldLabel: 'Cancellation Policy', fieldType: 'text', sortOrder: 3 },
      { fieldName: 'advanceBookingDays', fieldLabel: 'Advance Booking (days)', fieldType: 'number', sortOrder: 4 },
    ],
  },
};
