import React from 'react';
import { Code, Network, Settings, Users, Monitor, Server, Brain, HelpCircle, Filter } from 'lucide-react';
import { questionCategories, QuestionCategory } from '../utils/questionCategories';

interface CategoryFilterProps {
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  categoryCounts: { [key: string]: number };
}

const iconMap = {
  Code,
  Network,
  Settings,
  Users,
  Monitor,
  Server,
  Brain,
  HelpCircle
};

const CategoryFilter: React.FC<CategoryFilterProps> = ({
  selectedCategory,
  onCategoryChange,
  categoryCounts
}) => {
  const getColorClasses = (category: QuestionCategory, isSelected: boolean) => {
    const baseClasses = "flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer";
    
    if (isSelected) {
      switch (category.color) {
        case 'blue': return `${baseClasses} bg-blue-100 text-blue-800 border-2 border-blue-300`;
        case 'purple': return `${baseClasses} bg-purple-100 text-purple-800 border-2 border-purple-300`;
        case 'green': return `${baseClasses} bg-green-100 text-green-800 border-2 border-green-300`;
        case 'orange': return `${baseClasses} bg-orange-100 text-orange-800 border-2 border-orange-300`;
        case 'cyan': return `${baseClasses} bg-cyan-100 text-cyan-800 border-2 border-cyan-300`;
        case 'indigo': return `${baseClasses} bg-indigo-100 text-indigo-800 border-2 border-indigo-300`;
        case 'pink': return `${baseClasses} bg-pink-100 text-pink-800 border-2 border-pink-300`;
        default: return `${baseClasses} bg-gray-100 text-gray-800 border-2 border-gray-300`;
      }
    } else {
      return `${baseClasses} bg-white text-gray-700 border-2 border-gray-200 hover:border-gray-300 hover:bg-gray-50`;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
      <div className="flex items-center mb-4">
        <Filter className="w-5 h-5 text-gray-600 mr-2" />
        <h3 className="text-lg font-semibold text-gray-900">Filter by Category</h3>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* All Categories Option */}
        <button
          onClick={() => onCategoryChange('')}
          className={getColorClasses(
            { id: 'all', name: 'All', color: 'gray', icon: 'Filter' } as QuestionCategory,
            selectedCategory === ''
          )}
        >
          <Filter className="w-4 h-4 mr-2" />
          <span>All</span>
          <span className="ml-2 px-2 py-0.5 bg-gray-200 text-gray-700 rounded-full text-xs">
            {Object.values(categoryCounts).reduce((sum, count) => sum + count, 0)}
          </span>
        </button>

        {/* Category Options */}
        {questionCategories.map((category) => {
          const IconComponent = iconMap[category.icon as keyof typeof iconMap] || HelpCircle;
          const count = categoryCounts[category.id] || 0;
          const isSelected = selectedCategory === category.id;
          
          return (
            <button
              key={category.id}
              onClick={() => onCategoryChange(category.id)}
              className={getColorClasses(category, isSelected)}
              title={category.description}
            >
              <IconComponent className="w-4 h-4 mr-2" />
              <span className="truncate">{category.name}</span>
              {count > 0 && (
                <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                  isSelected 
                    ? 'bg-white bg-opacity-50' 
                    : 'bg-gray-200 text-gray-700'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CategoryFilter;