import { useEffect, useState } from 'react';
import { type Careers, processCareerRequest } from './career';

export const useCareers = () => {
  const [data, setData] = useState<Careers | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processCareerRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setData(await response.json());
  };

  useEffect(() => {
    void processLoad();
  }, []);

  return { data, isFailed, processLoad };
};
