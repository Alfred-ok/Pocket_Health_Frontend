/** Kenya's national emergency line, with 112 as the alternative. */
export const EMERGENCY_NUMBER = "999";
export const EMERGENCY_NUMBER_ALT = "112";

export interface EmergencyService {
  name: string;
  description: string;
  phone?: string;
  /** "alert-insurer" renders a "Call My Insurance" button that dials the person's own insurer. */
  action?: "alert-insurer";
}

export interface EmergencyServiceGroup {
  title: string;
  services: EmergencyService[];
}

export const EMERGENCY_SERVICE_GROUPS: EmergencyServiceGroup[] = [
  {
    title: "Medical and rescue",
    services: [
      { name: "Ambulance, Police or Fire", description: "National emergency line", phone: EMERGENCY_NUMBER },
      { name: "Kenya Red Cross", description: "Ambulance, accident and disaster rescue", phone: "1199" },
      { name: "Health Insurer", description: "Call the insurer on your policy", action: "alert-insurer" },
    ],
  },
  {
    title: "Someone to talk to, and protection",
    services: [
      {
        name: "Suicide prevention",
        description: "Befrienders Kenya. May not answer at night: if life is at risk, call 999",
        phone: "0722178177",
      },
      { name: "Gender-based violence", description: "National GBV helpline", phone: "1195" },
      { name: "Child protection", description: "Childline Kenya", phone: "116" },
    ],
  },
];
