import uuid

from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


def add_note(driver, text):
    driver.find_element(By.ID, "note-input").send_keys(text)
    driver.find_element(By.ID, "add-button").click()
    WebDriverWait(driver, 10).until(
        EC.text_to_be_present_in_element((By.ID, "notes"), text)
    )


def note_texts(driver):
    return [e.text for e in driver.find_elements(By.CLASS_NAME, "note-text")]


def delete_note(driver, text):
    xpath = f"//li[span[text()='{text}']]//button"
    button = driver.find_element(By.XPATH, xpath)
    button.click()
    WebDriverWait(driver, 10).until(EC.staleness_of(button))


def test_home_page_loads(driver, base_url):
    """The home page shows the title, heading and input form."""
    driver.get(base_url)
    assert driver.title == "Notes App"
    assert driver.find_element(By.TAG_NAME, "h1").text == "Notes"
    assert driver.find_element(By.ID, "note-input").is_displayed()


def test_add_note_is_saved_in_database(driver, base_url):
    """A new note appears and is still there after a reload (read from PostgreSQL)."""
    text = f"selenium note {uuid.uuid4().hex[:8]}"
    driver.get(base_url)
    add_note(driver, text)
    driver.refresh()
    assert text in note_texts(driver)
    delete_note(driver, text)


def test_delete_note(driver, base_url):
    """Deleting a note removes it from the list and the database."""
    text = f"to be deleted {uuid.uuid4().hex[:8]}"
    driver.get(base_url)
    add_note(driver, text)
    delete_note(driver, text)
    driver.refresh()
    assert text not in note_texts(driver)


def test_empty_note_is_rejected(driver, base_url):
    """Submitting an empty form does not create a note."""
    driver.get(base_url)
    before = len(note_texts(driver))
    driver.find_element(By.ID, "add-button").click()
    driver.refresh()
    assert len(note_texts(driver)) == before
