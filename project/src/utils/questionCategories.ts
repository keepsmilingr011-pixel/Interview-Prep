// Question categorization utility
export interface QuestionCategory {
  id: string;
  name: string;
  description: string;
  keywords: string[];
  icon: string;
  color: string;
}

export const questionCategories: QuestionCategory[] = [
  {
    id: 'dsa',
    name: 'Data Structures & Algorithms',
    description: 'Coding problems, algorithms, data structures',
    keywords: ['dsa', 'algorithm', 'data structure', 'coding', 'leetcode', 'array', 'tree', 'graph', 'dp', 'dynamic programming', 'sorting', 'searching'],
    icon: 'Code',
    color: 'blue'
  },
  {
    id: 'system-design',
    name: 'System Design',
    description: 'Architecture, scalability, distributed systems',
    keywords: ['system design', 'architecture', 'scalability', 'distributed', 'microservices', 'database design', 'load balancing', 'caching'],
    icon: 'Network',
    color: 'purple'
  },
  {
    id: 'technical',
    name: 'Technical Round',
    description: 'General technical questions and concepts',
    keywords: ['technical', 'technical round', 'programming', 'software', 'development', 'engineering'],
    icon: 'Settings',
    color: 'green'
  },
  {
    id: 'behavioral',
    name: 'Behavioral',
    description: 'HR questions, behavioral interviews',
    keywords: ['behavioral', 'hr', 'leadership', 'teamwork', 'conflict', 'motivation', 'experience', 'tell me about'],
    icon: 'Users',
    color: 'orange'
  },
  {
    id: 'frontend',
    name: 'Frontend',
    description: 'React, JavaScript, CSS, web development',
    keywords: ['frontend', 'react', 'javascript', 'css', 'html', 'web', 'ui', 'ux', 'dom', 'browser'],
    icon: 'Monitor',
    color: 'cyan'
  },
  {
    id: 'backend',
    name: 'Backend',
    description: 'APIs, databases, server-side development',
    keywords: ['backend', 'api', 'database', 'server', 'sql', 'nosql', 'rest', 'graphql', 'node', 'python', 'java'],
    icon: 'Server',
    color: 'indigo'
  },
  {
    id: 'machine-learning',
    name: 'Machine Learning',
    description: 'ML algorithms, data science, AI',
    keywords: ['machine learning', 'ml', 'ai', 'data science', 'neural network', 'deep learning', 'statistics', 'python', 'tensorflow', 'pytorch'],
    icon: 'Brain',
    color: 'pink'
  },
  {
    id: 'other',
    name: 'Other',
    description: 'Miscellaneous questions',
    keywords: [],
    icon: 'HelpCircle',
    color: 'gray'
  }
];

export function categorizeQuestion(title: string, description?: string, tags?: string[]): string {
  const text = `${title} ${description || ''} ${tags?.join(' ') || ''}`.toLowerCase();
  
  // Check each category except 'other'
  for (const category of questionCategories.slice(0, -1)) {
    for (const keyword of category.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return category.id;
      }
    }
  }
  
  // Default to 'other' if no category matches
  return 'other';
}

// New function to get all matching categories for a question
export function categorizeQuestionMultiple(title: string, description?: string, tags?: string[]): string[] {
  const text = `${title} ${description || ''} ${tags?.join(' ') || ''}`.toLowerCase();
  const matchingCategories: string[] = [];
  
  // Check each category except 'other'
  for (const category of questionCategories.slice(0, -1)) {
    for (const keyword of category.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        matchingCategories.push(category.id);
        break; // Don't add the same category multiple times
      }
    }
  }
  
  // If no categories match, return 'other'
  return matchingCategories.length > 0 ? matchingCategories : ['other'];
}

// Function to check if a question belongs to a specific category
export function questionBelongsToCategory(question: { title: string; description?: string; tags?: string[] }, categoryId: string): boolean {
  if (categoryId === '') return true; // 'All' category
  
  const categories = categorizeQuestionMultiple(question.title, question.description, question.tags);
  return categories.includes(categoryId);
}

export function getCategoryById(id: string): QuestionCategory | undefined {
  return questionCategories.find(cat => cat.id === id);
}

export function getCategoryColor(categoryId: string): string {
  const category = getCategoryById(categoryId);
  return category?.color || 'gray';
}

export function getCategoryIcon(categoryId: string): string {
  const category = getCategoryById(categoryId);
  return category?.icon || 'HelpCircle';
}