import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import * as XLSX from 'xlsx';

export async function POST(request: Request) {
  try {
    const { establecimiento, detalles } = await request.json();

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false, 
      auth: {
        user: process.env.EMAIL_USER, 
        pass: process.env.EMAIL_PASS, 
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const listaHtml = detalles.map((item: any) =>
      `<li style="margin-bottom: 5px;">
        <strong>${item.cantidadCarrito}x</strong> ${item.nombre_producto} 
        <span style="color: #666; font-size: 12px;">(${item.marca})</span>
       </li>`
    ).join('');

    const datosExcel = detalles.map((item: any) => ({
      'Establecimiento': establecimiento,
      'Insumo': item.nombre_producto,
      'Marca': item.marca || 'Genérico',
      'Tipo': item.tipo || 'N/A',
      'Cantidad Solicitada': item.cantidadCarrito
    }));

    const worksheet = XLSX.utils.json_to_sheet(datosExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Detalle Insumos");
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const mailOptions = {
      from: `"Plataforma Insumos DAEM" <${process.env.EMAIL_USER}>`,
      to: "admin@educasanantonio.cl",
      cc: "rcancino@sanantonio.cl",
      subject: `🚨 Nuevo Pedido - ${establecimiento}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
          <h2 style="color: #005EAD;">Nuevo pedido de insumos ingresado</h2>
          <p style="font-size: 16px;">El establecimiento <strong>${establecimiento}</strong> acaba de realizar una solicitud a través de la plataforma.</p>
          
          <h3 style="border-bottom: 2px solid #6EAF26; padding-bottom: 5px;">Detalle del pedido:</h3>
          <ul>
            ${listaHtml}
          </ul>
          
          <p style="margin-top: 20px; font-weight: bold; color: #333;">
            📎 Se ha adjuntado un archivo Excel con el detalle de esta solicitud.
          </p>
        </div>
      `,
      attachments: [
        {
          filename: `Pedido_${establecimiento.replace(/\s+/g, '_')}.xlsx`,
          content: excelBuffer 
        }
      ]
    };

    await transporter.sendMail(mailOptions);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error enviando correo:", error);
    return NextResponse.json({ error: 'Error interno enviando correo' }, { status: 500 });
  }
}