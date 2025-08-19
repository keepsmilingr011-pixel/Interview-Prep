import React from 'react';
import { Users, Shield, BookOpen, CheckCircle, Award, Target } from 'lucide-react';

const About: React.FC = () => {
  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            About InterviewPrep Hub
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Bridging the gap between alumni experiences and student success through authentic interview preparation
          </p>
        </div>

        {/* Mission Section */}
        <div className="bg-white rounded-lg shadow-sm p-8 mb-8">
          <div className="flex items-center mb-6">
            <Target className="w-8 h-8 text-blue-600 mr-3" />
            <h2 className="text-2xl font-bold text-gray-900">Our Mission</h2>
          </div>
          <p className="text-gray-700 leading-relaxed">
            InterviewPrep Hub was created to democratize access to authentic interview preparation materials. 
            We believe that every student deserves the opportunity to practice with real questions from top companies, 
            regardless of their network or background. By connecting verified alumni with aspiring students, 
            we're building a community that empowers the next generation of tech professionals.
          </p>
        </div>

        {/* How It Works */}
        <div className="bg-white rounded-lg shadow-sm p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
            <BookOpen className="w-8 h-8 text-blue-600 mr-3" />
            How It Works
          </h2>
          <div className="space-y-6">
            <div className="flex items-start">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mr-4">
                <span className="text-blue-600 font-semibold">1</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Alumni Share Real Questions</h3>
                <p className="text-gray-600">
                  Verified IIIT Manipur alumni upload actual interview questions they encountered, 
                  complete with company details and the year they were asked.
                </p>
              </div>
            </div>
            <div className="flex items-start">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mr-4">
                <span className="text-green-600 font-semibold">2</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">AI-Powered Verification</h3>
                <p className="text-gray-600">
                  Our AI moderator verifies the authenticity of contributors through LinkedIn profiles, 
                  ensuring only legitimate alumni can share questions.
                </p>
              </div>
            </div>
            <div className="flex items-start">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mr-4">
                <span className="text-purple-600 font-semibold">3</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Students Practice & Excel</h3>
                <p className="text-gray-600">
                  Students from any institute can access verified questions, practice with real scenarios, 
                  and boost their confidence for upcoming interviews.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Key Features */}
        <div className="bg-white rounded-lg shadow-sm p-8 mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
            <Award className="w-8 h-8 text-blue-600 mr-3" />
            Key Features
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex items-start">
              <CheckCircle className="w-6 h-6 text-green-600 mr-3 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Verified Alumni Network</h3>
                <p className="text-gray-600 text-sm">
                  Only verified IIIT Manipur alumni can upload questions
                </p>
              </div>
            </div>
            <div className="flex items-start">
              <CheckCircle className="w-6 h-6 text-green-600 mr-3 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">AI Moderation</h3>
                <p className="text-gray-600 text-sm">
                  LinkedIn-based verification ensures authenticity
                </p>
              </div>
            </div>
            <div className="flex items-start">
              <CheckCircle className="w-6 h-6 text-green-600 mr-3 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Categorized Questions</h3>
                <p className="text-gray-600 text-sm">
                  Filter by company, year, and question type
                </p>
              </div>
            </div>
            <div className="flex items-start">
              <CheckCircle className="w-6 h-6 text-green-600 mr-3 flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Free Access</h3>
                <p className="text-gray-600 text-sm">
                  All students can access questions at no cost
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Community Impact */}
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
            <Users className="w-8 h-8 text-blue-600 mr-3" />
            Community Impact
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
            <div>
              <div className="text-3xl font-bold text-blue-600 mb-2">500+</div>
              <div className="text-gray-700">Questions Shared</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-purple-600 mb-2">1000+</div>
              <div className="text-gray-700">Students Helped</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-green-600 mb-2">50+</div>
              <div className="text-gray-700">Companies Covered</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;