import React from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { ComingSoonPage } from '../../components/ComingSoonPage';

export const DoubtsComingSoon: React.FC = () => (
  <ComingSoonPage
    title="Doubt-Solving Forum"
    phaseLabel="Phase 3"
    icon={MessageCircleQuestion}
    description="Ask academic, research, and project doubts with threaded peer replies, file attachments, and accepted answers."
    highlights={[
      'Filter doubts by Academic, Research, or Project categories and subjects',
      'Threaded discussions with live Supabase Realtime answer updates',
      'Upvote helpful responses and mark an accepted solution',
    ]}
  />
);
