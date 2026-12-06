import React from 'react';
import { Users } from 'lucide-react';
import { ComingSoonPage } from '../../components/ComingSoonPage';

export const TeammatesComingSoon: React.FC = () => (
  <ComingSoonPage
    title="Project Teammate Finder"
    phaseLabel="Phase 2"
    icon={Users}
    description="Find RVCE peers for hackathons, DTL projects, and major/minor projects based on skills, department, and year."
    highlights={[
      'Create a team with needed skills and open member slots',
      'Search solo students and teams by technical stack, department, and year',
      'Send join requests or invites with atomic database approval',
    ]}
  />
);
