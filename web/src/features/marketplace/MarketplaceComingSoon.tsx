import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { ComingSoonPage } from '../../components/ComingSoonPage';

export const MarketplaceComingSoon: React.FC = () => (
  <ComingSoonPage
    title="Peer-to-Peer Campus Marketplace"
    phaseLabel="Phase 4"
    icon={ShoppingBag}
    description="Rent, borrow, or share scientific calculators, lab coats, textbooks, and electronics safely with verified RVCE peers."
    highlights={[
      'Date-bounded booking requests with overlap prevention in Postgres',
      'Owner approval workflow: Pending → Approved → Active → Returned',
      'Private contact reveal & real-time chat unlocked only after approval',
    ]}
  />
);
