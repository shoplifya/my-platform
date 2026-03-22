export interface TenantEntity {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  storeType: string;
  status: string;
  settings: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface TenantDomainEntity {
  id: string;
  tenantId: string;
  domain: string;
  type: string;
  isVerified: boolean;
  sslStatus: string;
  dnsRecords: Record<string, unknown>;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreConfigEntity {
  id: string;
  tenantId: string;
  currency: string;
  timezone: string;
  language: string;
  country: string;
  taxEnabled: boolean;
  taxRate: number;
  shippingConfig: Record<string, unknown>;
  socialLinks: Record<string, unknown>;
  contactInfo: Record<string, unknown>;
  businessHours: Record<string, unknown>;
  customConfig: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface AnalyticsConfigEntity {
  id: string;
  tenantId: string;
  facebookPixelId: string | null;
  tiktokPixelId: string | null;
  googleAnalyticsId: string | null;
  customScripts: unknown[];
  createdAt: Date;
  updatedAt: Date;
}

// Default store type configurations
export const STORE_TYPE_DEFAULTS: Record<string, Record<string, unknown>> = {
  restaurant: {
    features: ['menu', 'table_booking', 'delivery', 'takeaway', 'reviews'],
    defaultCategories: ['Appetizers', 'Main Course', 'Desserts', 'Drinks', 'Specials'],
    customFields: {
      preparationTime: { type: 'number', label: 'Preparation Time (min)' },
      calories: { type: 'number', label: 'Calories' },
      allergens: { type: 'multi_select', label: 'Allergens' },
      isVegetarian: { type: 'boolean', label: 'Vegetarian' },
      isVegan: { type: 'boolean', label: 'Vegan' },
      spiceLevel: { type: 'select', label: 'Spice Level', options: ['Mild', 'Medium', 'Hot', 'Extra Hot'] },
    },
  },
  real_estate: {
    features: ['property_listing', 'virtual_tour', 'contact_agent', 'mortgage_calculator'],
    defaultCategories: ['For Sale', 'For Rent', 'Commercial', 'Land', 'New Development'],
    customFields: {
      propertyType: { type: 'select', label: 'Property Type', options: ['House', 'Apartment', 'Villa', 'Townhouse', 'Studio'] },
      bedrooms: { type: 'number', label: 'Bedrooms' },
      bathrooms: { type: 'number', label: 'Bathrooms' },
      area: { type: 'number', label: 'Area (sq ft)' },
      yearBuilt: { type: 'number', label: 'Year Built' },
      parking: { type: 'boolean', label: 'Parking Available' },
      furnished: { type: 'select', label: 'Furnished', options: ['Furnished', 'Semi-Furnished', 'Unfurnished'] },
      location: { type: 'text', label: 'Location/Address' },
    },
  },
  ecommerce: {
    features: ['cart', 'checkout', 'wishlist', 'reviews', 'coupons', 'shipping'],
    defaultCategories: ['New Arrivals', 'Best Sellers', 'Sale', 'Featured'],
    customFields: {
      brand: { type: 'text', label: 'Brand' },
      material: { type: 'text', label: 'Material' },
      weight: { type: 'number', label: 'Weight (kg)' },
      dimensions: { type: 'text', label: 'Dimensions' },
      warranty: { type: 'text', label: 'Warranty' },
    },
  },
  hospital: {
    features: ['appointment_booking', 'doctor_profiles', 'departments', 'medical_records'],
    defaultCategories: ['General Medicine', 'Cardiology', 'Orthopedics', 'Pediatrics', 'Dental'],
    customFields: {
      specialization: { type: 'text', label: 'Specialization' },
      consultationFee: { type: 'number', label: 'Consultation Fee' },
      availableDays: { type: 'multi_select', label: 'Available Days' },
      experience: { type: 'number', label: 'Years of Experience' },
      qualification: { type: 'text', label: 'Qualification' },
    },
  },
  school: {
    features: ['courses', 'enrollment', 'grades', 'attendance', 'library'],
    defaultCategories: ['Primary', 'Secondary', 'Higher Education', 'Professional', 'Online'],
    customFields: {
      duration: { type: 'text', label: 'Duration' },
      instructor: { type: 'text', label: 'Instructor' },
      maxStudents: { type: 'number', label: 'Max Students' },
      level: { type: 'select', label: 'Level', options: ['Beginner', 'Intermediate', 'Advanced'] },
      prerequisites: { type: 'text', label: 'Prerequisites' },
      certificate: { type: 'boolean', label: 'Certificate Provided' },
    },
  },
  booking: {
    features: ['calendar', 'time_slots', 'recurring_booking', 'cancellation_policy'],
    defaultCategories: ['Consultation', 'Service', 'Event', 'Venue', 'Equipment'],
    customFields: {
      duration: { type: 'number', label: 'Duration (minutes)' },
      capacity: { type: 'number', label: 'Capacity' },
      location: { type: 'text', label: 'Location' },
      cancellationPolicy: { type: 'text', label: 'Cancellation Policy' },
      advanceBookingDays: { type: 'number', label: 'Advance Booking (days)' },
    },
  },
};
