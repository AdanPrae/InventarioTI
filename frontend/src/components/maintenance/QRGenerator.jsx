import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

const QRGenerator = ({ equipo_id, asset_tag }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!equipo_id) return;
    
    // Generar la URL basada en la ubicación actual
    const url = `${window.location.origin}/assets/${equipo_id}`;
    
    QRCode.toDataURL(url, { 
      width: 256, 
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    }, (err, url) => {
      if (err) {
        console.error('Error generando código QR:', err);
      } else {
        setQrDataUrl(url);
      }
    });
  }, [equipo_id]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = `QR_${asset_tag || equipo_id}.png`;
    link.href = qrDataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col items-center justify-center p-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-1">Código QR del Equipo</h3>
      {asset_tag && <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{asset_tag}</p>}
      
      {qrDataUrl ? (
        <>
          <div className="bg-white p-2 rounded-lg shadow-inner mb-6">
            <img 
              src={qrDataUrl} 
              alt={`QR Code for ${asset_tag || equipo_id}`} 
              className="w-48 h-48 object-contain" 
            />
          </div>
          <button 
            onClick={handleDownload}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-md transition-all shadow-sm hover:shadow"
            title="Descargar imagen PNG"
          >
            <Download size={18} />
            <span>Descargar QR</span>
          </button>
        </>
      ) : (
        <div className="w-48 h-48 bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-6 rounded-lg animate-pulse">
          <span className="text-gray-400 dark:text-gray-500">Generando...</span>
        </div>
      )}
    </div>
  );
};

export default QRGenerator;
