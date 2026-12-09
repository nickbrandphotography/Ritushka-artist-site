// Generated from "Artwork Records.ods" (Artwork Register + Lists) - one entry per
// register column, in register order, so the portal and its CSV export match the
// spreadsheet exactly. Field keys are the register's column headings.

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select';
export interface RegisterField { key: string; type: FieldType; options?: string[]; computed?: boolean }
export interface RegisterSection { title: string; fields: RegisterField[] }

export const registerSections: RegisterSection[] = [
  {
    "title": "Identification",
    "fields": [
      {
        "key": "Inventory ID",
        "type": "text"
      },
      {
        "key": "Title",
        "type": "text"
      },
      {
        "key": "Alternative / Working Title",
        "type": "text"
      },
      {
        "key": "Series / Collection",
        "type": "text"
      },
      {
        "key": "Year Created",
        "type": "text"
      },
      {
        "key": "Date Started",
        "type": "date"
      },
      {
        "key": "Date Completed",
        "type": "date"
      },
      {
        "key": "Status",
        "type": "select",
        "options": [
          "Available",
          "Reserved",
          "Sold",
          "On Hold",
          "Commission - In Progress",
          "Commission - Delivered",
          "On Loan",
          "Not For Sale",
          "Gifted",
          "Archived",
          "Donated",
          "Destroyed/Lost"
        ]
      }
    ]
  },
  {
    "title": "Artwork & Story",
    "fields": [
      {
        "key": "Medium",
        "type": "text"
      },
      {
        "key": "Support / Substrate",
        "type": "text"
      },
      {
        "key": "Surface / Texture",
        "type": "text"
      },
      {
        "key": "Style / Genre",
        "type": "text"
      },
      {
        "key": "Subject / Theme",
        "type": "text"
      },
      {
        "key": "Description",
        "type": "textarea"
      },
      {
        "key": "Sold",
        "type": "text"
      },
      {
        "key": "Inspiration / Location",
        "type": "textarea"
      },
      {
        "key": "Dominant Colours",
        "type": "text"
      },
      {
        "key": "Colour Palette / Hex",
        "type": "text"
      },
      {
        "key": "Keywords / Tags",
        "type": "textarea"
      },
      {
        "key": "Orientation",
        "type": "select",
        "options": [
          "Landscape",
          "Portrait",
          "Square",
          "Panoramic"
        ]
      }
    ]
  },
  {
    "title": "Dimensions",
    "fields": [
      {
        "key": "Height (mm)",
        "type": "number"
      },
      {
        "key": "Width (mm)",
        "type": "number"
      },
      {
        "key": "Depth (cm)",
        "type": "number"
      },
      {
        "key": "Height (in)",
        "type": "number",
        "computed": true
      },
      {
        "key": "Width (in)",
        "type": "number",
        "computed": true
      },
      {
        "key": "Depth (in)",
        "type": "number",
        "computed": true
      },
      {
        "key": "Framed?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Frame Description",
        "type": "textarea"
      },
      {
        "key": "Framed Height (cm)",
        "type": "number"
      },
      {
        "key": "Framed Width (cm)",
        "type": "number"
      },
      {
        "key": "Framed Depth (cm)",
        "type": "number"
      },
      {
        "key": "Weight (kg)",
        "type": "number"
      },
      {
        "key": "Edition Type",
        "type": "select",
        "options": [
          "Original",
          "Limited Edition Print",
          "Open Edition Print",
          "Diptych",
          "Triptych",
          "Study"
        ]
      },
      {
        "key": "Edition Number",
        "type": "text"
      },
      {
        "key": "Edition Size",
        "type": "text"
      },
      {
        "key": "Signed?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Signature Location",
        "type": "text"
      },
      {
        "key": "Certificate of Authenticity?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "COA Number",
        "type": "text"
      }
    ]
  },
  {
    "title": "Production Cost",
    "fields": [
      {
        "key": "Materials Cost",
        "type": "number"
      },
      {
        "key": "Framing Cost",
        "type": "number"
      },
      {
        "key": "Photography Cost",
        "type": "number"
      },
      {
        "key": "Other Costs",
        "type": "number"
      },
      {
        "key": "Total Cost to Produce",
        "type": "number",
        "computed": true
      },
      {
        "key": "Hours Spent",
        "type": "number"
      }
    ]
  },
  {
    "title": "Pricing & Sale",
    "fields": [
      {
        "key": "Currency",
        "type": "select",
        "options": [
          "AUD",
          "USD",
          "GBP",
          "EUR",
          "NZD",
          "CAD"
        ]
      },
      {
        "key": "List Price",
        "type": "number"
      },
      {
        "key": "Price per sq cm",
        "type": "number",
        "computed": true
      },
      {
        "key": "Discount",
        "type": "number"
      },
      {
        "key": "Sale Price",
        "type": "number"
      },
      {
        "key": "Gallery / Platform Fee %",
        "type": "number"
      },
      {
        "key": "Gallery / Platform Fee",
        "type": "number",
        "computed": true
      },
      {
        "key": "Net to Artist",
        "type": "number",
        "computed": true
      },
      {
        "key": "Gross Profit",
        "type": "number",
        "computed": true
      },
      {
        "key": "Tax / GST",
        "type": "number"
      },
      {
        "key": "Deposit Paid",
        "type": "number"
      },
      {
        "key": "Balance Due",
        "type": "number",
        "computed": true
      },
      {
        "key": "Payment Method",
        "type": "select",
        "options": [
          "Bank Transfer",
          "Credit Card",
          "PayPal",
          "Cash",
          "Afterpay / Instalment",
          "Art Money",
          "Other"
        ]
      },
      {
        "key": "Payment Status",
        "type": "select",
        "options": [
          "Unpaid",
          "Deposit Paid",
          "Paid in Full",
          "Payment Plan",
          "Refunded"
        ]
      },
      {
        "key": "Date Sold",
        "type": "date"
      },
      {
        "key": "Invoice Number",
        "type": "text"
      },
      {
        "key": "Sold Through",
        "type": "select",
        "options": [
          "Website",
          "Gallery",
          "Art Fair",
          "Studio / Direct",
          "Instagram / Social",
          "Agent",
          "Online Marketplace",
          "Commission",
          "Other"
        ]
      }
    ]
  },
  {
    "title": "Buyer / Collector",
    "fields": [
      {
        "key": "Buyer Name",
        "type": "text"
      },
      {
        "key": "Buyer Type",
        "type": "select",
        "options": [
          "Collector",
          "Interior Designer",
          "Architect",
          "Property Developer",
          "Luxury Homeowner",
          "Art Consultant",
          "Buyer's Agent",
          "Corporate Buyer",
          "Gallery / Curator",
          "Other"
        ]
      },
      {
        "key": "Buyer Email",
        "type": "text"
      },
      {
        "key": "Buyer Phone",
        "type": "text"
      },
      {
        "key": "Buyer Address / City",
        "type": "textarea"
      },
      {
        "key": "Buyer Country",
        "type": "text"
      },
      {
        "key": "Referred By",
        "type": "text"
      },
      {
        "key": "Added to Mailing List?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Repeat Collector?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Follow-up Notes",
        "type": "textarea"
      }
    ]
  },
  {
    "title": "Exhibition & Provenance",
    "fields": [
      {
        "key": "Exhibited?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Exhibition History",
        "type": "textarea"
      },
      {
        "key": "Awards / Recognition",
        "type": "textarea"
      },
      {
        "key": "Press / Publications",
        "type": "textarea"
      },
      {
        "key": "Provenance",
        "type": "textarea"
      },
      {
        "key": "Reproduction / Licensing Rights",
        "type": "textarea"
      }
    ]
  },
  {
    "title": "Location & Insurance",
    "fields": [
      {
        "key": "Current Location",
        "type": "text"
      },
      {
        "key": "On Loan To",
        "type": "text"
      },
      {
        "key": "Loan Return Date",
        "type": "date"
      },
      {
        "key": "Insured?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Insurance Value",
        "type": "number"
      },
      {
        "key": "Condition",
        "type": "select",
        "options": [
          "Excellent",
          "Very Good",
          "Good",
          "Minor Damage",
          "Needs Restoration",
          "Damaged"
        ]
      },
      {
        "key": "Condition Notes",
        "type": "textarea"
      }
    ]
  },
  {
    "title": "Logistics & Shipping",
    "fields": [
      {
        "key": "Packaged Length (cm)",
        "type": "number"
      },
      {
        "key": "Packaged Width (cm)",
        "type": "number"
      },
      {
        "key": "Packaged Depth (cm)",
        "type": "number"
      },
      {
        "key": "Shipping Weight (kg)",
        "type": "number"
      },
      {
        "key": "Crating Required?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Ready to Hang?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Hanging Hardware",
        "type": "text"
      },
      {
        "key": "Shipping Method",
        "type": "select",
        "options": [
          "Courier",
          "Art Freight / Specialist",
          "Australia Post",
          "Hand Delivery",
          "Local Pickup",
          "International Freight"
        ]
      },
      {
        "key": "Shipping Cost",
        "type": "number"
      },
      {
        "key": "Tracking Number",
        "type": "text"
      },
      {
        "key": "Date Shipped",
        "type": "date"
      },
      {
        "key": "Delivery Confirmed?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Digital / Web / SEO",
    "fields": [
      {
        "key": "Photographed?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "Image File Name(s)",
        "type": "text"
      },
      {
        "key": "Number of Images",
        "type": "number"
      },
      {
        "key": "Mockups Created",
        "type": "text"
      },
      {
        "key": "URL Slug",
        "type": "text"
      },
      {
        "key": "Live Webpage URL",
        "type": "text"
      },
      {
        "key": "Listed Online?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      },
      {
        "key": "SEO Meta Title",
        "type": "text"
      },
      {
        "key": "SEO Meta Description",
        "type": "textarea"
      },
      {
        "key": "Image Alt Text",
        "type": "textarea"
      },
      {
        "key": "Social Posted?",
        "type": "select",
        "options": [
          "Yes",
          "No"
        ]
      }
    ]
  },
  {
    "title": "Notes",
    "fields": [
      {
        "key": "General Notes",
        "type": "textarea"
      },
      {
        "key": "Last Updated",
        "type": "text",
        "computed": true
      }
    ]
  },
  // Added for the website (not a column of "Artwork Records.ods"); read live by src/lib/live.ts.
  {
    "title": "Website",
    "fields": [
      {
        "key": "Available Page Position",
        "type": "number"
      },
      {
        "key": "Shown Beside",
        "type": "text"
      }
    ]
  }
];

export const registerFields: RegisterField[] = registerSections.flatMap(s => s.fields);
