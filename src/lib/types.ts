export interface BusinessCardFields {
  firstName: string;
  lastName: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  mobile: string;
  website: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  notes: string;
}

export const EMPTY_FIELDS: BusinessCardFields = {
  firstName: "",
  lastName: "",
  title: "",
  company: "",
  email: "",
  phone: "",
  mobile: "",
  website: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  country: "",
  notes: "",
};

export const FIELD_LABELS: Record<keyof BusinessCardFields, string> = {
  firstName: "First Name",
  lastName: "Last Name",
  title: "Title",
  company: "Company",
  email: "Email",
  phone: "Phone",
  mobile: "Mobile",
  website: "Website",
  address: "Address",
  city: "City",
  state: "State",
  zip: "ZIP",
  country: "Country",
  notes: "Notes",
};

export function toGhlPayload(fields: BusinessCardFields) {
  return {
    first_name: fields.firstName.trim(),
    last_name: fields.lastName.trim(),
    name: [fields.firstName, fields.lastName].filter(Boolean).join(" ").trim(),
    email: fields.email.trim(),
    phone: fields.phone.trim() || fields.mobile.trim(),
    mobile: fields.mobile.trim(),
    company: fields.company.trim(),
    company_name: fields.company.trim(),
    title: fields.title.trim(),
    website: fields.website.trim(),
    address: fields.address.trim(),
    city: fields.city.trim(),
    state: fields.state.trim(),
    zip: fields.zip.trim(),
    country: fields.country.trim(),
    notes: fields.notes.trim(),
    source: "Business Card Scanner",
  };
}
