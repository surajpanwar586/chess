const originals = [
  {
    id: "beginner",
    name: "Pip",
    level: "Beginner",
    difficulty: "Very Easy",
    color: "#65a30d",
    skill: 0,
    depth: 2,
    description: "Learn the moves against a gentle opponent."
  },
  {
    id: "novice",
    name: "Bindi",
    level: "Novice",
    difficulty: "Easy",
    color: "#16a34a",
    skill: 4,
    depth: 5,
    description: "Practice spotting simple captures."
  },
  {
    id: "intermediate",
    name: "Neel",
    level: "Intermediate",
    difficulty: "Medium",
    color: "#0284c7",
    skill: 0,
    depth: 2,
    description: "Try short tactics against a less forgiving opponent."
  },
  {
    id: "advanced",
    name: "Kesar",
    level: "Advanced",
    difficulty: "Hard",
    color: "#d97706",
    skill: 12,
    depth: 12,
    description: "Challenge your chess strategy."
  },
  {
    id: "expert",
    name: "Tej",
    level: "Expert",
    difficulty: "Very Hard",
    color: "#dc2626",
    skill: 16,
    depth: 16,
    description: "Face a powerful opponent."
  },
  {
    id: "master",
    name: "Vajra",
    level: "Master",
    difficulty: "Extreme",
    color: "#9333ea",
    skill: 20,
    depth: 20,
    description: "Our strongest computer opponent."
  }
];

const additional = [
  { id: "tara", name: "Tara", base: "beginner", color: "#0891b2", style: "knight", description: "Likes to jump with knights." },
  { id: "golu", name: "Golu", base: "beginner", color: "#ea580c", style: "pawn", description: "Pushes pawns whenever possible." },
  { id: "meera", name: "Meera", base: "novice", color: "#c026d3", style: "center", description: "Fights for the four central squares." },
  { id: "veer", name: "Veer", base: "novice", color: "#2563eb", style: "check", description: "Looks for checks before captures." },
  { id: "badal", name: "Badal", base: "intermediate", color: "#0d9488", skill: 2, depth: 3 },
  { id: "nira", name: "Nira", base: "intermediate", color: "#db2777", skill: 4, depth: 4 },
  { id: "arav", name: "Arav", base: "intermediate", color: "#4f46e5", skill: 6, depth: 6 },
  { id: "tulsi", name: "Tulsi", base: "advanced", color: "#15803d", skill: 8, depth: 8 },
  { id: "agni", name: "Agni", base: "advanced", color: "#b91c1c", skill: 10, depth: 10 },
  { id: "zoya", name: "Zoya", base: "advanced", color: "#a21caf", skill: 13, depth: 13 },
  { id: "dhruv", name: "Dhruv", base: "expert", color: "#0369a1", skill: 15, depth: 15 },
  { id: "shakti", name: "Shakti", base: "expert", color: "#7c3aed", skill: 18, depth: 18 },
];

export const bots = [...originals, ...additional.map(bot => ({
  ...originals.find(item => item.id === bot.base), ...bot,
}))];
