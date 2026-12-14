export interface TeamMember {
  name: string;
  role: string;
  background: string;
  badge: string;
  image: string;
  objectPosition?: string;
}

export const teamMembers: TeamMember[] = [
  {
    name: "Aditya Anand",
    role: "Co-Founder · Electrical Systems & Business",
    background: "B.Tech + M.Tech EE, IIT Bombay '26",
    badge: "IIT BOMBAY",
    image: "/aditya.png",
  },
  {
    name: "Sajal Deolikar",
    role: "Co-Founder · Embedded Systems & Algorithms",
    background: "B.Tech EE, IIT Bombay '25",
    badge: "IIT BOMBAY",
    image: "/sajal.png",
  },
  {
    name: "Sannidhya Kaushal",
    role: "Co-Founder · Mechanical Design & Vehicle Integration",
    background: "B.Tech EE, IIT Bombay '25",
    badge: "IIT BOMBAY",
    image: "/sannidhya.jpg",
  },
  {
    name: "Devyanee Mundhe",
    role: "Founding Team · Strategy Head",
    background: "Philosophy Hons, LSR '25",
    badge: "LSR",
    image: "/devyanee.jpg",
  },
  {
    name: "Divakar Kumar",
    role: "Founding Team · Operations Head",
    background: "B.Tech Civil, IIT Bombay '26",
    badge: "IIT BOMBAY",
    image: "/divakar.jpg",
  },
  {
    name: "Kshitij Vaze",
    role: "Founding Team · Embedded Engineer",
    background: "B.Tech EnTC PCCOE '25",
    badge: "PCCOE",
    image: "/kshitij.jpg",
  },
  {
    name: "Harshvardhan Korgaonkar",
    role: "Mechanical Design Engineer",
    background: "B.Tech, Mechanical Engineering - COEP '25",
    badge: "COEP",
    image: "/harshvardhan.jpg",
    objectPosition: "center 35%",
  },
  {
    name: "Soham Ganesh Devne",
    role: "Embedded Systems Engineer",
    background: "B.E., Electronics & Telecommunication, Pune Institute of Computer Technology '26",
    badge: "PICT",
    image: "/soham.jpg",
  },
  {
    name: "Arkapravo Patra",
    role: "Mechanical RnD Engineer",
    background: "Mechanical Engineering, IIT Bombay '26",
    badge: "IIT BOMBAY",
    image: "/arkapravo.jpg",
    objectPosition: "center top",
  },
  {
    name: "Aryan Thakur",
    role: "Business Operations",
    background: "B.Tech ECE, NSUT '26",
    badge: "NSUT",
    image: "/aryan.jpg",
    objectPosition: "center top",
  },
  {
    name: "Hrishikesh Vijay Mavily",
    role: "Embedded Systems Engineer",
    background: "B.Tech, Aerospace, IIT Bombay '27",
    badge: "IIT BOMBAY",
    image: "/hrishikesh.jpg",
    objectPosition: "center 30%",
  },
];
