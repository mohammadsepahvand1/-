import React from 'react';
import { DestinationConnector } from '../../components/DestinationConnector';

export const CustomRtmpPage: React.FC = () => {
  return <DestinationConnector initialCustomOnly={true} />;
};
