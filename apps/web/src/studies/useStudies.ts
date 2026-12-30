import { useEffect, useState } from 'react';
import { processPendingStudy, processStudyRequest, type Study } from './study';

export const useStudies = () => {
  const [studies, setStudies] = useState<Study[] | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  const processLoad = async () => {
    const response = await processStudyRequest('GET');
    setIsFailed(!response?.ok);
    if (response?.ok) setStudies(((await response.json()) as Study[]).map(processPendingStudy));
  };

  useEffect(() => {
    void processLoad();
  }, []);

  return { studies, setStudies, isFailed, processLoad };
};
