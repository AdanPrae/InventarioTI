import React, { useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../../services/api';
import { FileText } from 'lucide-react';

const ReportePDF = ({ orden }) => {
  const [loading, setLoading] = useState(false);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(value || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    return date.toLocaleDateString('es-MX', options).replace('.', '');
  };

  const generatePDF = async () => {
    setLoading(true);
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;
      let startY = 20;
      
      // Intentar obtener el logo
      let imgData = null;
      try {
        const res = await api.get('/catalogs/logo/current', { responseType: 'blob' });
        imgData = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(res.data);
        });
      } catch (err) {
        // No logo found, continue
      }

      if (imgData) {
        doc.addImage(imgData, 'PNG', 14, 10, 35, 18, '', 'FAST');
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('PROYECTO ROBERTO', 55, 18);
        
        doc.setFontSize(14);
        doc.setFont('helvetica', 'normal');
        doc.text('Reporte de Servicio Técnico', 55, 25);
        
        doc.setFontSize(12);
        doc.text(`Folio: ${orden?.folio || 'N/A'}`, 55, 32);
        startY = 40;
      } else {
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('PROYECTO ROBERTO', 14, 25);
        
        doc.setFontSize(14);
        doc.setFont('helvetica', 'normal');
        doc.text('Reporte de Servicio Técnico', 14, 32);
        
        doc.setFontSize(12);
        doc.text(`Folio: ${orden?.folio || 'N/A'}`, 14, 39);
        startY = 45;
      }

      // Línea divisoria
      doc.setLineWidth(0.5);
      doc.line(14, startY, pageWidth - 14, startY);
      startY += 10;

      const equipo = orden?.equipo || orden?.asset || {};

      // Sección: DATOS DEL EQUIPO
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DATOS DEL EQUIPO', 14, startY);
      startY += 8;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`ID: ${equipo.asset_tag || equipo.id || 'N/A'}`, 14, startY);
      doc.text(`Cat: ${equipo.categoria || 'N/A'}`, 70, startY);
      doc.text(`Marca: ${equipo.marca || 'N/A'}`, 130, startY);
      startY += 6;
      doc.text(`Modelo: ${equipo.modelo || 'N/A'}`, 14, startY);
      doc.text(`Serie: ${equipo.serial_number || equipo.numero_serie || equipo.serial || 'N/A'}`, 70, startY);
      startY += 6;
      doc.text(`Ubicación: ${equipo.ubicacion || 'N/A'}`, 14, startY);
      doc.text(`Responsable: ${equipo.assigned_to || equipo.responsable || 'N/A'}`, 70, startY);
      
      startY += 10;
      doc.setLineWidth(0.2);
      doc.line(14, startY, pageWidth - 14, startY);
      startY += 10;

      // Sección: DATOS DEL SERVICIO
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DATOS DEL SERVICIO', 14, startY);
      startY += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Tipo: ${orden?.tipo_servicio?.toUpperCase() || 'N/A'}`, 14, startY);
      doc.text(`Prioridad: ${orden?.prioridad?.toUpperCase() || 'N/A'}`, 70, startY);
      startY += 6;
      doc.text(`Ingreso: ${formatDate(orden?.fecha_ingreso)}`, 14, startY);
      doc.text(`Entrega: ${formatDate(orden?.fecha_cierre)}`, 70, startY);
      startY += 6;
      
      const analistaAsignado = orden?.analista_asignado || 'N/A';
      doc.text(`Analista asignado: ${analistaAsignado}`, 14, startY);
      if (orden?.analista_realizo) {
        doc.text(`Ejecutó: ${orden.analista_realizo}`, 100, startY);
      }
      
      startY += 10;
      doc.line(14, startY, pageWidth - 14, startY);
      startY += 10;

      // Sección: DIAGNÓSTICO INICIAL
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DIAGNÓSTICO INICIAL', 14, startY);
      startY += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'italic');
      const diagInicial = doc.splitTextToSize(`"${orden?.diagnostico_inicial || 'Sin diagnóstico inicial'}"`, pageWidth - 28);
      doc.text(diagInicial, 14, startY);
      startY += (diagInicial.length * 5) + 8;

      // CHECKLIST DE REVISIÓN (Tabla)
      const checklist = orden?.checklist || [];
      if (checklist.length > 0) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('CHECKLIST DE REVISIÓN', 14, startY);
        startY += 4;
        
        const checklistData = checklist.map((c, index) => [
          index + 1,
          c.item_nombre || c.descripcion || 'Ítem',
          c.estado?.toUpperCase().replace('_', ' ') || 'PENDIENTE'
        ]);

        autoTable(doc, {
          startY: startY,
          head: [['#', 'Actividad', 'Estado']],
          body: checklistData,
          theme: 'striped',
          headStyles: { fillColor: [4, 120, 87] },
          margin: { left: 14, right: 14 },
        });
        startY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : startY + 20;
      } else {
        startY += 5;
      }

      // ACCIONES REALIZADAS (Tabla)
      const acciones = orden?.acciones || orden?.acciones_correctivas || [];
      if (acciones.length > 0) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('ACCIONES REALIZADAS', 14, startY);
        startY += 4;
        
        const accionesData = acciones.map((a, index) => [
          index + 1,
          a.catalogo_nombre || a.accion_catalogo?.nombre || a.nombre || a.accion || 'Acción',
          a.descripcion || 'Sin detalle'
        ]);

        autoTable(doc, {
          startY: startY,
          head: [['#', 'Acción', 'Detalle']],
          body: accionesData,
          theme: 'striped',
          headStyles: { fillColor: [4, 120, 87] }, // emerald-700
          margin: { left: 14, right: 14 },
        });
        startY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : startY + 20;
      } else {
        startY += 5;
      }

      // REFACCIONES UTILIZADAS (Tabla)
      const refacciones = orden?.refacciones || [];
      if (refacciones.length > 0) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('REFACCIONES UTILIZADAS', 14, startY);
        startY += 4;
        
        let totalCosto = 0;
        const refData = refacciones.map((r, index) => {
          const costo = parseFloat(r.costo_total || r.costo || 0);
          totalCosto += costo;
          return [
            index + 1,
            r.nombre || 'Refacción',
            r.cantidad || 1,
            formatCurrency(costo)
          ];
        });

        // Add total row
        refData.push([
          { content: 'Total:', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold' } }, 
          { content: formatCurrency(totalCosto), styles: { fontStyle: 'bold' } }
        ]);

        autoTable(doc, {
          startY: startY,
          head: [['#', 'Refacción', 'Qty', 'Costo']],
          body: refData,
          theme: 'striped',
          headStyles: { fillColor: [4, 120, 87] },
          margin: { left: 14, right: 14 },
        });
        startY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : startY + 20;
      } else {
        startY += 5;
      }

      // DIAGNÓSTICO FINAL
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DIAGNÓSTICO FINAL', 14, startY);
      startY += 8;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'italic');
      const diagFinal = doc.splitTextToSize(`"${orden?.diagnostico_final || 'Sin diagnóstico final'}"`, pageWidth - 28);
      doc.text(diagFinal, 14, startY);
      startY += (diagFinal.length * 5) + 8;

      // ESTADO FINAL
      doc.line(14, startY, pageWidth - 14, startY);
      startY += 10;
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      const isCerrada = orden?.estado === 'cerrada';
      const estadoText = isCerrada
        ? `ESTADO FINAL: ✅ ${equipo.estado?.toUpperCase() || 'OPERATIVO'}` 
        : `ESTADO DE LA ORDEN: ⏳ ${orden?.estado?.toUpperCase() || 'EN PROCESO'}`;
      doc.text(estadoText, 14, startY);
      
      startY += 15;
      
      // EVIDENCIAS ADJUNTAS
      const evidencias = orden?.evidencias || [];
      if (evidencias.length > 0) {
        // Página dedicada a evidencias
        doc.addPage();
        startY = 20;

        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('EVIDENCIAS ADJUNTAS', 14, startY);
        doc.setLineWidth(0.5);
        doc.line(14, startY + 3, doc.internal.pageSize.width - 14, startY + 3);
        startY += 12;
        
        const token = localStorage.getItem('itam_token');
        const baseUrl = api.defaults.baseURL;
        const pageW = doc.internal.pageSize.width;
        const pageH = doc.internal.pageSize.height;
        const margin = 14;
        const maxImgW = pageW - margin * 2;  // full width minus margins
        const maxImgH = 170;  // max height per image (leaves room for label + margins)

        for (const ev of evidencias) {
          const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(ev.ruta_archivo || ev.nombre_archivo || '');
          if (isImage) {
            try {
              // Use dedicated API proxy endpoint with auth to avoid CORS/static-file issues
              const proxyUrl = `${api.defaults.baseURL}/maintenance/evidencias/file/${ev.id}`;

              // Fetch with auth token
              const imgData = await new Promise(async (resolve, reject) => {
                try {
                  const resp = await fetch(proxyUrl, {
                    headers: token ? { 'Authorization': `Bearer ${token}` } : {}
                  });
                  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                  const blob = await resp.blob();
                  const reader = new FileReader();
                  reader.onloadend = () => resolve(reader.result);
                  reader.onerror = reject;
                  reader.readAsDataURL(blob);
                } catch (e) {
                  reject(e);
                }
              });

              // Get image natural dimensions for proportional scaling
              const imgInfo = await new Promise((resolve) => {
                const tmp = new Image();
                tmp.onload = () => resolve({ w: tmp.naturalWidth, h: tmp.naturalHeight });
                tmp.onerror = () => resolve({ w: 4, h: 3 }); // fallback 4:3
                tmp.src = imgData;
              });

              const ratio = imgInfo.w / imgInfo.h;
              let drawW = maxImgW;
              let drawH = drawW / ratio;
              if (drawH > maxImgH) {
                drawH = maxImgH;
                drawW = drawH * ratio;
              }

              // Needs a new page?
              if (startY + drawH + 16 > pageH - margin) {
                doc.addPage();
                startY = 20;
              }

              // Image label
              doc.setFontSize(9);
              doc.setFont('helvetica', 'bold');
              doc.setTextColor(100, 100, 100);
              doc.text(ev.nombre_archivo || 'Imagen adjunta', margin, startY);
              startY += 5;
              doc.setTextColor(0, 0, 0);

              // Center image horizontally
              const xPos = (pageW - drawW) / 2;
              doc.addImage(imgData, 'JPEG', xPos, startY, drawW, drawH, '', 'FAST');
              startY += drawH + 12;

            } catch (err) {
              console.error('Error loading image for PDF:', err);
              doc.setFontSize(10);
              doc.setFont('helvetica', 'normal');
              doc.setTextColor(180, 0, 0);
              doc.text(`[No se pudo cargar: ${ev.nombre_archivo}]`, margin, startY);
              doc.setTextColor(0, 0, 0);
              startY += 8;
            }
          } else {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Documento: ${ev.nombre_archivo || 'Archivo'}`, margin, startY);
            startY += 8;
          }
        }
      }
      
      startY += 15;

      // Firma estática (Rubén Adán Zavala Baltazar)
      // Si el espacio es muy pequeño para la firma, agregar nueva página
      if (startY > doc.internal.pageSize.height - 40) {
        doc.addPage();
        startY = 25;
      }

      doc.setFont('helvetica', 'normal');
      doc.text('_________________________________', 14, startY);
      startY += 6;
      doc.setFont('helvetica', 'bold');
      doc.text('Rubén Adán Zavala Baltazar', 14, startY);
      startY += 5;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Líder de Tecnologías de la Información', 14, startY);
      startY += 5;
      
      const fechaParaFirma = isCerrada ? formatDate(orden?.fecha_cierre) : formatDate(new Date().toISOString());
      doc.text(`Fecha de emisión: ${fechaParaFirma}`, 14, startY);

      // Descargar el PDF
      const pdfFileName = `Reporte_Servicio_${orden?.folio || 'ORD'}.pdf`;
      doc.save(pdfFileName);

    } catch (error) {
      console.error('Error al generar PDF:', error);
      alert('Hubo un error al generar el PDF. Por favor intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={generatePDF}
      disabled={loading}
      className={`flex items-center justify-center gap-2 px-5 py-2.5 text-white font-medium rounded-md transition-all shadow-sm ${
        loading 
          ? 'bg-gray-400 dark:bg-gray-600 cursor-not-allowed' 
          : 'bg-emerald-600 hover:bg-emerald-700 hover:shadow'
      }`}
    >
      <FileText size={18} />
      <span>{loading ? 'Generando PDF...' : '📄 Descargar Reporte PDF'}</span>
    </button>
  );
};

export default ReportePDF;
