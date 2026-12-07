import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardScreen } from './screens/DashboardScreen';
import { CourseHubScreen } from './screens/CourseHubScreen';
import { StudyCockpitScreen } from './screens/StudyCockpitScreen';
import { MistakesLabScreen } from './screens/MistakesLabScreen';
import { GlossaryScreen } from './screens/GlossaryScreen';
import { ProfileScreen } from './screens/ProfileScreen';

const PortalRouter: React.FC = () => {
  const { screen, activeSession, resumingSession } = useApp();

  if (activeSession) {
    const sessionKey = `${activeSession.subject}-${activeSession.mode}-${activeSession.selectedTopics.join(',')}-${activeSession.title}-${resumingSession ? 'resume' : 'fresh'}`;
    return <StudyCockpitScreen key={sessionKey} />;
  }

  switch (screen) {
    case 'dashboard':
      return <DashboardScreen />;
    case 'course-private-law':
      return <CourseHubScreen subject="private-law" />;
    case 'course-accounting':
      return <CourseHubScreen subject="accounting" />;
    case 'course-economics':
      return <CourseHubScreen subject="economics" />;
    case 'mistakes':
      return <MistakesLabScreen />;
    case 'glossary':
      return <GlossaryScreen />;
    case 'profile':
      return <ProfileScreen />;
    default:
      return <DashboardScreen />;
  }
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <Layout>
        <PortalRouter />
      </Layout>
    </AppProvider>
  );
};

export default App;
