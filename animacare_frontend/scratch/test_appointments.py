import asyncio
from playwright.async_api import async_playwright

async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        
        # Capture console messages
        page.on("console", lambda msg: print(f"[CONSOLE]: {msg.type}: {msg.text}"))
        page.on("pageerror", lambda err: print(f"[PAGE ERROR]: {err}"))
        
        print("Navigating to login page...")
        await page.goto("http://localhost:5173")
        await page.wait_for_timeout(2000)
        
        # Click on Citizen / Pet Owner role card
        print("Clicking Citizen role...")
        await page.click("text=Citizen / Pet Owner")
        await page.wait_for_timeout(500)
        
        print("Filling credentials...")
        await page.fill("input[name='username']", "Anish")
        await page.fill("input[name='password']", "password123")
        
        print("Submitting login...")
        await page.click("button[type='submit']")
        await page.wait_for_timeout(2000)
        
        print("Navigating to appointments...")
        await page.goto("http://localhost:5173/citizen/appointments")
        await page.wait_for_timeout(2000)
        
        # Check if the page is loaded
        print("Page URL:", page.url)
        
        # Find and click "Schedule Visit"
        print("Clicking Schedule Visit...")
        await page.click("button:has-text('Schedule Visit')")
        await page.wait_for_timeout(2000)
        
        # Let's print the modal element html if it exists
        modal = await page.query_selector(".modal-card")
        if modal:
            print("Modal found! Inner HTML:")
            print(await modal.inner_html())
        else:
            print("Modal not found in DOM!")
            
        await browser.close()

asyncio.run(run())
