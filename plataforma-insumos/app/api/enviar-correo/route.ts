import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export async function POST(request: Request) {
  try {
    const { solicitudId, fechaPedido, establecimiento, detalles } = await request.json();

    const fechaObj = fechaPedido ? new Date(fechaPedido) : new Date();
    const anio = fechaObj.toLocaleDateString('es-CL', {
      timeZone: 'America/Santiago',
      year: 'numeric',
    });
    const fechaFormateada = fechaObj.toLocaleDateString('es-CL', {
      timeZone: 'America/Santiago',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    const idCorrelativo = String(solicitudId ?? 0).padStart(4, '0');
    const numeroSalida = `${idCorrelativo}-${anio}`;
    const nombreArchivoEst = establecimiento
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    // ---------------------------------------------------------
    // 1. GENERAR EXCEL (.xlsx)
    // ---------------------------------------------------------
    const datosExcel = detalles.map((item: any) => ({
      'N° Salida': numeroSalida,
      'Fecha': fechaFormateada,
      'Establecimiento': establecimiento,
      'Insumo': String(item.nombre_producto || '').trim(),
      'Marca': String(item.marca || 'Genérico').trim(),
      'Tipo': String(item.tipo || 'N/A').trim(),
      'Cantidad Solicitada': item.cantidadCarrito,
    }));

    const worksheet = XLSX.utils.json_to_sheet(datosExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Detalle Insumos');
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // ---------------------------------------------------------
    // 2. GENERAR PDF DE SALIDA DE BODEGA (.pdf)
    // ---------------------------------------------------------
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter',
    });

    const margenIzq = 18;
    const anchoPagina = doc.internal.pageSize.getWidth();

    // Encabezado institucional
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(0, 94, 173); // Azul DAEM
    doc.text('DIRECCIÓN DE EDUCACIÓN MUNICIPAL (DAEM)', margenIzq, 18);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(80, 80, 80);
    doc.text('Ilustre Municipalidad de San Antonio', margenIzq, 23);

    // Línea divisoria superior
    doc.setDrawColor(0, 94, 173);
    doc.setLineWidth(0.6);
    doc.line(margenIzq, 27, anchoPagina - margenIzq, 27);

    // Título principal
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(20, 20, 20);
    doc.text(`SALIDA DE BODEGA N° ${numeroSalida}`, anchoPagina / 2, 37, { align: 'center' });

    // Tabla de insumos
    const totalUnidades = detalles.reduce(
      (acc: number, item: any) => acc + Number(item.cantidadCarrito || 0),
      0
    );

    const filasTabla = detalles.map((item: any) => [
      String(item.cantidadCarrito),
      String(item.nombre_producto || '').trim(),
    ]);

    autoTable(doc, {
      startY: 44,
      margin: { left: margenIzq, right: margenIzq },
      head: [['Cantidad', 'Descripción del Insumo']],
      body: filasTabla,
      foot: [[`Total: ${totalUnidades}`, '']],
      theme: 'grid',
      headStyles: {
        fillColor: [0, 94, 173],
        textColor: 255,
        fontStyle: 'bold',
        halign: 'left',
      },
      footStyles: {
        fillColor: [240, 244, 248],
        textColor: [20, 20, 20],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 28, fontStyle: 'bold' },
        1: { halign: 'left' },
      },
      styles: {
        font: 'helvetica',
        fontSize: 9.5,
        cellPadding: 3,
        textColor: [30, 30, 30],
      },
    });

    // Posición después de la tabla (con control de salto de página)
    let yActual = (doc as any).lastAutoTable.finalY + 14;
    if (yActual > 225) {
      doc.addPage();
      yActual = 25;
    }

    // Campos de establecimiento y fecha
    doc.setFontSize(10.5);
    doc.setTextColor(20, 20, 20);

    doc.setFont('helvetica', 'bold');
    doc.text('Establecimiento:', margenIzq, yActual);
    doc.setFont('helvetica', 'normal');
    doc.text(String(establecimiento), margenIzq + 34, yActual);

    yActual += 8;
    doc.setFont('helvetica', 'bold');
    doc.text('Fecha del Pedido:', margenIzq, yActual);
    doc.setFont('helvetica', 'normal');
    doc.text(fechaFormateada, margenIzq + 34, yActual);

    // Campos vacíos de recepción y firma
    yActual += 20;
    doc.setFont('helvetica', 'bold');
    doc.text('Recibe:', margenIzq, yActual);
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.3);
    doc.line(margenIzq + 18, yActual + 1, anchoPagina - margenIzq, yActual + 1);

    yActual += 16;
    doc.text('Firma:', margenIzq, yActual);
    doc.line(margenIzq + 18, yActual + 1, anchoPagina - margenIzq, yActual + 1);

    const pdfBuffer = Buffer.from(doc.output('arraybuffer'));

    // ---------------------------------------------------------
    // 3. ENVIAR CORREO CON AMBOS ADJUNTOS
    // ---------------------------------------------------------
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    const listaHtml = detalles
      .map(
        (item: any) =>
          `<li style="margin-bottom: 5px;">
            <strong>${item.cantidadCarrito}x</strong> ${String(item.nombre_producto || '').trim()} 
            <span style="color: #666; font-size: 12px;">(${String(item.marca || 'Genérico').trim()})</span>
          </li>`
      )
      .join('');

    const mailOptions = {
      from: `"Plataforma Insumos DAEM" <${process.env.EMAIL_USER}>`,
      to: 'admin@educasanantonio.cl',
      // cc: "copia@educasanantonio.cl",
      subject: `🚨 Nuevo Pedido N° ${numeroSalida} - ${establecimiento}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #005EAD;">Nuevo pedido de insumos ingresado (N° ${numeroSalida})</h2>
          <p style="font-size: 16px;">El establecimiento <strong>${establecimiento}</strong> acaba de realizar una solicitud el <strong>${fechaFormateada}</strong>.</p>
          
          <h3 style="border-bottom: 2px solid #6EAF26; padding-bottom: 5px;">Detalle del pedido (${totalUnidades} unidades):</h3>
          <ul>
            ${listaHtml}
          </ul>
          
          <p style="margin-top: 20px; font-weight: bold; color: #333;">
            📎 Se adjunta el archivo Excel con el detalle y el PDF de Salida de Bodega listo para imprimir.
          </p>
        </div>
      `,
      attachments: [
        {
          filename: `Pedido_${numeroSalida}_${nombreArchivoEst}.xlsx`,
          content: excelBuffer,
        },
        {
          filename: `Salida_Bodega_${numeroSalida}_${nombreArchivoEst}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    };

    await transporter.sendMail(mailOptions);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error enviando correo:', error);
    return NextResponse.json({ error: 'Error interno enviando correo' }, { status: 500 });
  }
}