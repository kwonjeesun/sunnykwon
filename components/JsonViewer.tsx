import React from 'react';

interface JsonViewerProps {
  data: any;
}

const JsonViewer: React.FC<JsonViewerProps> = ({ data }) => {
  return (
    <div className="bg-slate-900 text-slate-50 p-4 rounded-lg overflow-auto max-h-[600px] text-xs font-mono">
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
};

export default JsonViewer;