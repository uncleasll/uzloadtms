"""
Invoice PDF — matches sample PDF exactly:
- TOPTRUCK logo box (left) | From: Silkroad llc ... | To: Broker
- Invoice #XXXX title
- Date / Due date / PO number / Route / Driver
- Table: # | Date | Delivery | Description | Amount  (dark header)
- Total row (right-aligned, bold)
"""
import io
from datetime import date, timedelta
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle,
    Paragraph, Spacer
)
from app.models.models import Load


DARK   = colors.HexColor("#111827")
GRAY   = colors.HexColor("#6b7280")
BORDER = colors.HexColor("#cccccc")
TH_BG  = colors.HexColor("#1a2332")   # dark navy header matching UI


def _fmt_date(d) -> str:
    if not d:
        return ""
    try:
        return d.strftime("%m/%d/%y")
    except Exception:
        return str(d)


def generate_invoice_pdf(load: Load) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=letter,
        rightMargin=0.75 * inch, leftMargin=0.75 * inch,
        topMargin=0.75 * inch, bottomMargin=0.75 * inch,
    )

    story = []

    # ── Styles ────────────────────────────────────────────────────────────────
    normal = ParagraphStyle("n", fontName="Helvetica", fontSize=9, leading=13, textColor=DARK)
    bold   = ParagraphStyle("b", fontName="Helvetica-Bold", fontSize=9, leading=13, textColor=DARK)
    small  = ParagraphStyle("s", fontName="Helvetica", fontSize=8, leading=11, textColor=GRAY)

    def P(text, style=normal): return Paragraph(text, style)

    # ── Top header table: logo | From | To ────────────────────────────────────
    broker_name = load.broker.name if load.broker else ""
    broker_addr = f"{load.broker.city or ''}, {load.broker.state or ''}" if load.broker else ""
    from_text = (
        "From:<br/>"
        "<b>Silkroad llc</b><br/>"
        ",<br/>"
        "Email: asilbekkarimov066@gmail.com<br/>"
        "Phone: (970) 610-8065"
    )
    to_text = (
        "To:<br/>"
        f"<b>{broker_name}</b><br/>"
        f"{broker_addr}<br/>"
    )

    logo_cell = Table(
        [[P("<b>TOPTRUCK</b>", bold), P("<font size='7'>COMPANY</font>", small)]],
        colWidths=[0.7 * inch, 0.6 * inch],
    )
    logo_cell.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))

    header_tbl = Table(
        [[logo_cell, P(from_text, normal), P(to_text, normal)]],
        colWidths=[1.4 * inch, 3.4 * inch, 2.3 * inch],
    )
    header_tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
        ("LINEAFTER", (0, 0), (1, 0), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(header_tbl)
    story.append(Spacer(1, 14))

    # ── Invoice title ─────────────────────────────────────────────────────────
    title_style = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=13, textColor=DARK, spaceAfter=6)
    story.append(Paragraph(f"Invoice #{load.load_number}", title_style))

    # Invoice date = actual_delivery_date or load_date
    inv_date = load.actual_delivery_date or load.load_date
    due_date = (inv_date + timedelta(days=30)) if inv_date else None

    pickup = next((s for s in load.stops if s.stop_type.value == "pickup"), None)
    delivery = next((s for s in load.stops if s.stop_type.value == "delivery"), None)
    pickup_loc  = f"{pickup.city}, {pickup.state}"   if pickup   else ""
    delivery_loc = f"{delivery.city}, {delivery.state}" if delivery else ""
    route = f"{pickup_loc} - {delivery_loc}" if pickup_loc or delivery_loc else ""

    driver_name = load.driver.name if load.driver else ""
    truck_unit  = load.truck.unit_number if load.truck else ""
    trailer_unit = load.trailer.unit_number if load.trailer else ""

    meta_style = ParagraphStyle("meta", fontName="Helvetica", fontSize=9, leading=14, textColor=DARK)
    story.append(Paragraph(f"Date: {_fmt_date(inv_date)}", meta_style))
    story.append(Paragraph(f"Due date: {_fmt_date(due_date)}", meta_style))
    story.append(Spacer(1, 6))
    story.append(Paragraph(f"PO number: {load.po_number or ''}", meta_style))
    story.append(Paragraph(route, meta_style))
    story.append(Paragraph(f"{driver_name} / {truck_unit} / {trailer_unit}", meta_style))
    story.append(Spacer(1, 14))

    # ── Invoice line items table ───────────────────────────────────────────────
    th_style = ParagraphStyle("th", fontName="Helvetica-Bold", fontSize=9, textColor=colors.white, alignment=TA_LEFT)
    th_r     = ParagraphStyle("thr", fontName="Helvetica-Bold", fontSize=9, textColor=colors.white, alignment=TA_RIGHT)
    td_style = ParagraphStyle("td", fontName="Helvetica", fontSize=9, textColor=DARK, alignment=TA_LEFT)
    td_r     = ParagraphStyle("tdr", fontName="Helvetica", fontSize=9, textColor=DARK, alignment=TA_RIGHT)
    td_rb    = ParagraphStyle("tdrb", fontName="Helvetica-Bold", fontSize=9, textColor=DARK, alignment=TA_RIGHT)

    table_data = [[
        Paragraph("#", th_style),
        Paragraph("Date", th_style),
        Paragraph("Delivery", th_style),
        Paragraph("Description", th_style),
        Paragraph("Amount", th_r),
    ]]

    # Base load line (only if rate > 0)
    rows = []
    if load.rate and load.rate > 0:
        desc = f"Miles: {pickup_loc} - {delivery_loc} distance: {load.loaded_miles}mi/{load.empty_miles}mi"
        rows.append({
            "date": _fmt_date(load.load_date),
            "delivery": _fmt_date(load.actual_delivery_date),
            "description": desc,
            "amount": load.rate,
        })

    # Services
    for svc in load.services:
        svc_delivery = _fmt_date(delivery.stop_date if delivery else None)
        svc_delivery_loc = delivery_loc
        desc = f"{svc.service_type.value} advanced/Delivery: {svc_delivery_loc}"
        if svc.notes:
            desc += f" - {svc.notes}"
        amt = svc.invoice_amount if svc.add_deduct == "Add" else -svc.invoice_amount
        rows.append({
            "date": _fmt_date(svc.created_at.date() if svc.created_at else load.load_date),
            "delivery": svc_delivery,
            "description": desc,
            "amount": amt,
        })

    if not rows:
        rows.append({"date": _fmt_date(load.load_date), "delivery": _fmt_date(load.actual_delivery_date), "description": "No items", "amount": 0})

    for i, row in enumerate(rows):
        amt_str = f"${row['amount']:,.2f}" if row["amount"] >= 0 else f"-${abs(row['amount']):,.2f}"
        table_data.append([
            Paragraph(str(i + 1), td_style),
            Paragraph(row["date"], td_style),
            Paragraph(row["delivery"], td_style),
            Paragraph(row["description"], td_style),
            Paragraph(amt_str, td_r),
        ])

    # Total
    total = sum(r["amount"] for r in rows)
    total_str = f"${total:,.2f}" if total >= 0 else f"-${abs(total):,.2f}"
    table_data.append([
        Paragraph("", td_style),
        Paragraph("", td_style),
        Paragraph("", td_style),
        Paragraph("Total:", td_rb),
        Paragraph(total_str, td_rb),
    ])

    col_w = [0.3*inch, 0.8*inch, 0.8*inch, 4.3*inch, 1.0*inch]
    tbl = Table(table_data, colWidths=col_w, repeatRows=1)
    tbl.setStyle(TableStyle([
        # Header
        ("BACKGROUND", (0, 0), (-1, 0), TH_BG),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        # Grid
        ("GRID", (0, 0), (-1, -2), 0.5, BORDER),
        ("LINEABOVE", (0, -1), (-1, -1), 1, DARK),
        # Row alternating
        ("ROWBACKGROUNDS", (0, 1), (-1, -2), [colors.white, colors.HexColor("#f9f9f9")]),
        # Total row
        ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#fffbe6")),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        # Padding
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    story.append(tbl)

    doc.build(story)
    buf.seek(0)
    return buf.read()


def generate_settlement_pdf(settlement) -> bytes:
    """
    Settlement PDF — xuddi sample PDF dek:
    TOPTRUCK logo | Silkroad llc info (o'ng)
    Settlement #XXXX
    Date / Driver / Truck / Pay to / Address / Pay rate
    Table: Load# | Pickup | Delivery | Description | Empty | Loaded | Amount
    Subtotal / Settlement total / Balance due
    Footer: uzLoads TMS and Driver App
    """
    from app.models.models import Settlement
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=letter,
        rightMargin=0.7*inch, leftMargin=0.7*inch,
        topMargin=0.65*inch, bottomMargin=0.9*inch,
    )
    story = []

    DARK   = colors.HexColor("#111827")
    BORDER = colors.HexColor("#cccccc")
    TH_BG  = colors.HexColor("#1a2332")

    normal = ParagraphStyle("n",  fontName="Helvetica",      fontSize=9,  leading=13, textColor=DARK)
    bold9  = ParagraphStyle("b9", fontName="Helvetica-Bold", fontSize=9,  leading=13, textColor=DARK)
    bold11 = ParagraphStyle("b11",fontName="Helvetica-Bold", fontSize=11, leading=15, textColor=DARK)
    small  = ParagraphStyle("sm", fontName="Helvetica",      fontSize=8,  leading=11, textColor=colors.HexColor("#6b7280"))

    def P(txt, s=normal): return Paragraph(str(txt) if txt else "", s)

    # ── Header: logo | company info ──────────────────────────────────────────
    logo_inner = Table([[P("<b>TOPTRUCK</b>",bold9), P("<font size='7'>COMPANY</font>",small)]],
                       colWidths=[0.7*inch, 0.6*inch])
    logo_inner.setStyle(TableStyle([
        ("VALIGN",(0,0),(-1,-1),"MIDDLE"),
        ("BOX",(0,0),(-1,-1),0.5,BORDER),
        ("TOPPADDING",(0,0),(-1,-1),6), ("BOTTOMPADDING",(0,0),(-1,-1),6),
        ("LEFTPADDING",(0,0),(-1,-1),6), ("RIGHTPADDING",(0,0),(-1,-1),4),
    ]))
    company_style = ParagraphStyle("co", fontName="Helvetica-Bold", fontSize=10,
                                   leading=14, textColor=DARK, alignment=2)
    sub_style     = ParagraphStyle("su", fontName="Helvetica", fontSize=9,
                                   leading=13, textColor=DARK, alignment=2)
    hdr = Table([
        [logo_inner,
         [P("<b>Silkroad llc</b>", company_style),
          P("Email: asilbekkarimov066@gmail.com", sub_style),
          P("Phone: (970) 610-8065", sub_style)]]
    ], colWidths=[1.5*inch, 5.6*inch])
    hdr.setStyle(TableStyle([
        ("VALIGN",(0,0),(-1,-1),"TOP"),
        ("ALIGN",(1,0),(1,0),"RIGHT"),
    ]))
    story.append(hdr)
    story.append(Spacer(1, 16))

    # ── Settlement title + meta ───────────────────────────────────────────────
    driver = settlement.driver
    drv_name  = driver.name if driver else ""
    drv_truck = settlement.driver.name if driver else ""  # truck from load items

    # find truck from items
    truck_unit = ""
    for item in settlement.items:
        if item.load and item.load.truck:
            truck_unit = item.load.truck.unit_number
            break

    pay_rate_str = ""
    if driver:
        pay_rate_str = f"{driver.pay_rate_loaded} / {driver.pay_rate_empty} per mile"

    story.append(P(f"<b>Settlement #{settlement.settlement_number}</b>", bold11))
    story.append(Spacer(1, 8))

    meta_lines = [
        f"Date: {_fmt_date(settlement.date)}",
        f"Driver: {drv_name}",
        f"Truck: {truck_unit}",
        f"Pay to: {settlement.payable_to or drv_name}",
    ]
    for line in meta_lines:
        story.append(P(line, normal))

    if driver and driver.phone:
        story.append(P(f"Phone: {driver.phone}", normal))
    story.append(P(f"Pay rate: {pay_rate_str}", normal))
    story.append(Spacer(1, 14))

    # ── Load items table ──────────────────────────────────────────────────────
    th_s  = ParagraphStyle("th",  fontName="Helvetica-Bold", fontSize=8, textColor=colors.white)
    th_r  = ParagraphStyle("thr", fontName="Helvetica-Bold", fontSize=8, textColor=colors.white, alignment=2)
    td_s  = ParagraphStyle("td",  fontName="Helvetica", fontSize=8, textColor=DARK)
    td_r  = ParagraphStyle("tdr", fontName="Helvetica", fontSize=8, textColor=DARK, alignment=2)
    td_rb = ParagraphStyle("tdrb",fontName="Helvetica-Bold", fontSize=8, textColor=DARK, alignment=2)
    td_lb = ParagraphStyle("tdlb",fontName="Helvetica-Bold", fontSize=8, textColor=DARK)

    table_data = [[
        P("Load#",  th_s), P("Pickup",   th_s), P("Delivery", th_s),
        P("Description", th_s), P("Empty", th_r), P("Loaded", th_r), P("Amount", th_r),
    ]]

    total_empty  = 0
    total_loaded = 0
    total_amount = 0.0
    load_items   = [i for i in settlement.items if i.item_type == "load"]
    other_items  = [i for i in settlement.items if i.item_type != "load"]

    for item in load_items:
        load = item.load
        pickup   = next((s for s in load.stops if s.stop_type.value == "pickup"),   None) if load else None
        delivery = next((s for s in load.stops if s.stop_type.value == "delivery"), None) if load else None
        pickup_loc   = f"{pickup.city}, {pickup.state}"    if pickup   else ""
        delivery_loc = f"{delivery.city}, {delivery.state}" if delivery else ""
        empty_m  = load.empty_miles  if load else 0
        loaded_m = load.loaded_miles if load else 0
        total_empty  += empty_m
        total_loaded += loaded_m
        total_amount += item.amount
        amt_str = f"${item.amount:,.2f}" if item.amount >= 0 else f"-${abs(item.amount):,.2f}"
        table_data.append([
            P(str(load.load_number) if load else "", td_s),
            P(pickup_loc,   td_s),
            P(delivery_loc, td_s),
            P(item.description or "", td_s),
            P(str(empty_m),  td_r),
            P(str(loaded_m), td_r),
            P(amt_str, td_r),
        ])

    for item in other_items:
        total_amount += item.amount
        amt_str = f"${item.amount:,.2f}" if item.amount >= 0 else f"-${abs(item.amount):,.2f}"
        table_data.append([
            P("", td_s), P("", td_s), P("", td_s),
            P(item.description or item.item_type, td_s),
            P("", td_r), P("", td_r), P(amt_str, td_r),
        ])

    # Subtotal row
    sub_str = f"${total_amount:,.2f}" if total_amount >= 0 else f"-${abs(total_amount):,.2f}"
    table_data.append([
        P(""), P(""), P(""),
        P("Subtotal:", td_lb),
        P(str(total_empty),  td_rb),
        P(str(total_loaded), td_rb),
        P(sub_str, td_rb),
    ])

    cw = [0.55*inch, 1.1*inch, 1.1*inch, 2.45*inch, 0.6*inch, 0.6*inch, 0.75*inch]
    tbl = Table(table_data, colWidths=cw, repeatRows=1)
    tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0,0), (-1,0),  TH_BG),
        ("FONTNAME",      (0,0), (-1,0),  "Helvetica-Bold"),
        ("TEXTCOLOR",     (0,0), (-1,0),  colors.white),
        ("GRID",          (0,0), (-1,-2), 0.5, BORDER),
        ("LINEABOVE",     (0,-1),(-1,-1), 1,   DARK),
        ("ROWBACKGROUNDS",(0,1), (-1,-2), [colors.white, colors.HexColor("#f9f9f9")]),
        ("BACKGROUND",    (0,-1),(-1,-1), colors.HexColor("#f2f2f2")),
        ("FONTNAME",      (0,-1),(-1,-1), "Helvetica-Bold"),
        ("TOPPADDING",    (0,0), (-1,-1), 5),
        ("BOTTOMPADDING", (0,0), (-1,-1), 5),
        ("LEFTPADDING",   (0,0), (-1,-1), 5),
        ("RIGHTPADDING",  (0,0), (-1,-1), 5),
        ("VALIGN",        (0,0), (-1,-1), "MIDDLE"),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 6))

    # ── Settlement total + Balance due ────────────────────────────────────────
    payments_total = sum(p.amount for p in settlement.payments)
    balance_due    = settlement.balance_due
    settle_total   = settlement.settlement_total

    summary_data = [
        ["", "", "Settlement total:", f"${settle_total:,.2f}"],
        ["", "", "Balance due:",      f"${balance_due:,.2f}"],
    ]
    stbl = Table(summary_data, colWidths=[2.65*inch, 0.6*inch, 2.5*inch, 1.4*inch])
    stbl.setStyle(TableStyle([
        ("FONTNAME",      (0,0), (-1,-1), "Helvetica-Bold"),
        ("FONTSIZE",      (0,0), (-1,-1), 9),
        ("ALIGN",         (2,0), (2,-1),  "RIGHT"),
        ("ALIGN",         (3,0), (3,-1),  "RIGHT"),
        ("BOX",           (2,0), (3,-1),  0.5, BORDER),
        ("LINEBELOW",     (2,0), (3,0),   0.5, BORDER),
        ("TOPPADDING",    (0,0), (-1,-1), 5),
        ("BOTTOMPADDING", (0,0), (-1,-1), 5),
        ("LEFTPADDING",   (2,0), (2,-1),  8),
        ("RIGHTPADDING",  (3,0), (3,-1),  8),
        ("BACKGROUND",    (2,0), (3,-1),  colors.HexColor("#f9f9f9")),
    ]))
    story.append(stbl)

    # ── Footer ─────────────────────────────────────────────────────────────────
    story.append(Spacer(1, 24))
    footer_style = ParagraphStyle("ft", fontName="Helvetica", fontSize=8,
                                  textColor=colors.HexColor("#6b7280"), alignment=1)
    story.append(P("uzLoads TMS and Driver App", footer_style))
    story.append(P("uzloads.net", footer_style))

    doc.build(story)
    buf.seek(0)
    return buf.read()
